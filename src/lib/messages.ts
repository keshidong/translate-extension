import type { BrowserProviderId } from '@/src/lib/provider-catalog';

export const SETTINGS_KEY = 'translate-extension:settings';
export const DEFAULT_TRANSLATION_CONCURRENCY = 5;
export const MIN_TRANSLATION_CONCURRENCY = 1;
export const MAX_TRANSLATION_CONCURRENCY = 20;

export interface TranslateSettings {
  providerId: BrowserProviderId;
  targetLanguage: string;
  apiBaseUrl: string;
  modelName: string;
  llmTokenKey: string;
  translationConcurrency: number;
}

export const DEFAULT_SETTINGS: TranslateSettings = {
  providerId: 'openai',
  targetLanguage: 'zh-CN',
  apiBaseUrl: 'https://api.openai.com/v1',
  modelName: 'gpt-4.1-mini',
  llmTokenKey: '',
  translationConcurrency: DEFAULT_TRANSLATION_CONCURRENCY,
};

export function normalizeTranslationConcurrency(value: unknown): number {
  const numericValue =
    typeof value === 'number'
      ? value
      : typeof value === 'string'
        ? Number.parseInt(value, 10)
        : Number.NaN;

  if (!Number.isFinite(numericValue)) {
    return DEFAULT_TRANSLATION_CONCURRENCY;
  }

  return Math.min(
    MAX_TRANSLATION_CONCURRENCY,
    Math.max(MIN_TRANSLATION_CONCURRENCY, Math.trunc(numericValue)),
  );
}

export type BackgroundMessage =
  | { type: 'settings:get' }
  | { type: 'settings:update'; payload: Partial<TranslateSettings> }
  | { type: 'options:open' }
  | {
      type: 'translation:run';
      payload: {
        text: string;
      };
    }
  | {
      type: 'translation:abort';
      payload: {
        targetRequestIds: string[];
      };
    };

export interface BackgroundRequestEnvelope {
  requestId: string;
  message: BackgroundMessage;
}

export type BackgroundInboundMessage = BackgroundMessage | BackgroundRequestEnvelope;

export type TokenState = 'configured' | 'optional' | 'missing';

export interface OverlayPayload {
  providerId: BrowserProviderId;
  targetLanguage: string;
  apiBaseUrl: string;
  modelName: string;
  tokenState: TokenState;
  translationConcurrency: number;
}

export type ContentMessage = {
  type: 'overlay:toggle';
  payload: OverlayPayload;
};

export interface SettingsResponse {
  settings: TranslateSettings;
}

export interface StatusResponse {
  ok: boolean;
}

export interface TranslationSuccessResponse {
  ok: true;
  translatedText: string;
  skipped: boolean;
  providerId: BrowserProviderId;
  providerLabel: string;
  modelName: string;
}

export interface TranslationErrorResponse {
  ok: false;
  error: string;
}

export type TranslationResponse = TranslationSuccessResponse | TranslationErrorResponse;

export type BackgroundResponse =
  | SettingsResponse
  | StatusResponse
  | TranslationResponse;
