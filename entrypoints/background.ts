import { isTokenOptional } from '@/src/lib/provider-catalog';
import { translateTextWithPiAi } from '@/src/lib/translation';
import {
  type BackgroundResponse,
  DEFAULT_SETTINGS,
  SETTINGS_KEY,
  normalizeTranslationConcurrency,
  type BackgroundMessage,
  type BackgroundRequestEnvelope,
  type ContentMessage,
  type OverlayPayload,
  type SettingsResponse,
  type StatusResponse,
  type TokenState,
  type TranslationResponse,
  type TranslateSettings,
} from '@/src/lib/messages';

const activeTranslationRequests = new Map<string, AbortController>();

export default defineBackground(() => {
  browser.runtime.onInstalled.addListener(async () => {
    const settings = await getSettings();
    await browser.storage.local.set({
      [SETTINGS_KEY]: settings,
    });
  });

  browser.action.onClicked.addListener(async (tab) => {
    if (!tab.id) {
      return;
    }

    await toggleOverlay(tab.id);
  });

  browser.runtime.onMessage.addListener((message: unknown, _sender, sendResponse) => {
    const request = unwrapBackgroundMessage(message);
    if (!request) {
      return;
    }

    void handleMessage(request.message, request.requestId)
      .then((response) => {
        sendResponse(response satisfies BackgroundResponse);
      })
      .catch((error) => {
        sendResponse(toUnexpectedBackgroundResponse(request.message, error));
      });

    return true;
  });
});

async function handleMessage(
  message: BackgroundMessage,
  requestId?: string,
): Promise<SettingsResponse | StatusResponse | TranslationResponse> {
  switch (message.type) {
    case 'settings:get':
      return {
        settings: await getSettings(),
      };

    case 'settings:update':
      return {
        settings: await saveSettings(message.payload),
      };

    case 'options:open':
      await browser.runtime.openOptionsPage();
      return {
        ok: true,
      };

    case 'translation:run':
      try {
        const settings = await getSettings();
        const controller = requestId ? new AbortController() : null;

        if (requestId && controller) {
          activeTranslationRequests.set(requestId, controller);
        }

        const result = await translateTextWithPiAi(
          settings,
          message.payload.text,
          controller?.signal,
        );

        return {
          ok: true,
          translatedText: result.translatedText,
          skipped: result.skipped,
          providerId: result.providerId,
          providerLabel: result.providerLabel,
          modelName: result.modelName,
        };
      } catch (error) {
        return {
          ok: false,
          error: error instanceof Error ? error.message : 'Translation failed.',
        };
      } finally {
        if (requestId) {
          activeTranslationRequests.delete(requestId);
        }
      }

    case 'translation:abort':
      message.payload.targetRequestIds.forEach((targetRequestId) => {
        activeTranslationRequests.get(targetRequestId)?.abort();
      });

      return {
        ok: true,
      }
  }
}

function unwrapBackgroundMessage(
  payload: unknown,
): { message: BackgroundMessage; requestId?: string } | null {
  if (!payload || typeof payload !== 'object') {
    return null;
  }

  if (isBackgroundMessage(payload)) {
    return {
      message: payload,
    };
  }

  if (!isBackgroundRequestEnvelope(payload)) {
    return null;
  }

  return {
    message: payload.message,
    requestId: payload.requestId,
  };
}

function isBackgroundMessage(payload: unknown): payload is BackgroundMessage {
  return (
    !!payload &&
    typeof payload === 'object' &&
    'type' in payload &&
    typeof payload.type === 'string'
  );
}

function isBackgroundRequestEnvelope(payload: unknown): payload is BackgroundRequestEnvelope {
  return (
    !!payload &&
    typeof payload === 'object' &&
    'requestId' in payload &&
    typeof payload.requestId === 'string' &&
    'message' in payload &&
    isBackgroundMessage(payload.message)
  );
}

function toUnexpectedBackgroundResponse(
  message: BackgroundMessage,
  error: unknown,
): BackgroundResponse {
  const fallbackError =
    error instanceof Error ? error.message : 'Background request failed.';

  switch (message.type) {
    case 'settings:get':
      return {
        settings: DEFAULT_SETTINGS,
      };

    case 'settings:update':
      return {
        settings: DEFAULT_SETTINGS,
      };

    case 'options:open':
      return {
        ok: false,
      };

    case 'translation:run':
      return {
        ok: false,
        error: fallbackError,
      };

    case 'translation:abort':
      return {
        ok: false,
      };
  }
}

async function getSettings(): Promise<TranslateSettings> {
  const stored = await browser.storage.local.get(SETTINGS_KEY);
  return normalizeSettings(stored[SETTINGS_KEY] as Partial<TranslateSettings> | undefined);
}

function normalizeSettings(settings?: Partial<TranslateSettings>): TranslateSettings {
  return {
    ...DEFAULT_SETTINGS,
    ...settings,
    translationConcurrency: normalizeTranslationConcurrency(settings?.translationConcurrency),
  };
}

async function saveSettings(
  nextPatch: Partial<TranslateSettings>,
): Promise<TranslateSettings> {
  const nextSettings = normalizeSettings({
    ...(await getSettings()),
    ...nextPatch,
  });

  await browser.storage.local.set({
    [SETTINGS_KEY]: nextSettings,
  });

  return nextSettings;
}

async function toggleOverlay(tabId: number): Promise<void> {
  try {
    const settings = await getSettings();
    await browser.tabs.sendMessage(tabId, {
      type: 'overlay:toggle',
      payload: toOverlayPayload(settings),
    } satisfies ContentMessage);
  } catch (error) {
    console.warn('Unable to toggle the content-script overlay on this tab.', error);
  }
}

function toOverlayPayload(settings: TranslateSettings): OverlayPayload {
  return {
    providerId: settings.providerId,
    targetLanguage: settings.targetLanguage,
    apiBaseUrl: settings.apiBaseUrl.trim(),
    modelName: settings.modelName.trim(),
    tokenState: getTokenState(settings),
    translationConcurrency: normalizeTranslationConcurrency(settings.translationConcurrency),
  };
}

function getTokenState(settings: TranslateSettings): TokenState {
  if (settings.llmTokenKey.trim().length > 0) {
    return 'configured';
  }

  if (isTokenOptional(settings.providerId)) {
    return 'optional';
  }

  return 'missing';
}
