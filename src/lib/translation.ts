import { completeSimple, getModels, type Api, type Model } from '@mariozechner/pi-ai';

import {
  OPENAI_COMPATIBLE_PROVIDER_ID,
  getProviderLabel,
  type BrowserProviderId,
} from '@/src/lib/provider-catalog';
import { isKnownPiProvider } from '@/src/lib/providers';
import { isTokenOptional } from '@/src/lib/provider-catalog';
import type { TranslateSettings } from '@/src/lib/messages';

export interface TranslationRunResult {
  translatedText: string;
  skipped: boolean;
  providerId: BrowserProviderId;
  providerLabel: string;
  modelName: string;
}

const NO_TRANSLATION_NEEDED_MARKER = '[[NO_TRANSLATION_NEEDED]]';

export async function translateTextWithPiAi(
  settings: TranslateSettings,
  sourceText: string,
  signal?: AbortSignal,
): Promise<TranslationRunResult> {
  const trimmedText = sourceText.trim();
  if (!trimmedText) {
    throw new Error('No text selected to translate.');
  }

  const model = resolveModel(settings);
  const apiKey = resolveApiKey(settings);

  if (!apiKey && !isTokenOptional(settings.providerId)) {
    throw new Error(`Provider "${getProviderLabel(settings.providerId)}" requires an API key.`);
  }

  const response = await completeSimple(
    model,
    {
      systemPrompt:
        [
          'You are a professional translator and language detector.',
          `Your target language is ${settings.targetLanguage}.`,
          `If the input text is already primarily written in ${settings.targetLanguage}, or if it is non-linguistic boilerplate that does not need translation, return exactly ${NO_TRANSLATION_NEEDED_MARKER}.`,
          'Otherwise, return only the translated text.',
          'Preserve meaning, tone, lists, and formatting.',
          'Do not explain your work and do not add prefixes.',
        ].join(' '),
      messages: [
        {
          role: 'user',
          content: [
            `Check whether the following text needs translation into ${settings.targetLanguage}.`,
            `If it does, translate it. If not, return exactly ${NO_TRANSLATION_NEEDED_MARKER}.`,
            '',
            trimmedText,
          ].join('\n'),
          timestamp: Date.now(),
        },
      ],
    },
    {
      apiKey,
      reasoning: model.reasoning ? 'minimal' : undefined,
      signal,
    },
  );

  const translatedText = response.content
    .filter((block) => block.type === 'text')
    .map((block) => block.text.trim())
    .filter(Boolean)
    .join('\n\n');

  if (!translatedText) {
    throw new Error('The selected model returned no translated text.');
  }

  const skipped = translatedText === NO_TRANSLATION_NEEDED_MARKER;

  return {
    translatedText: skipped ? '' : translatedText,
    skipped,
    providerId: settings.providerId,
    providerLabel: getProviderLabel(settings.providerId),
    modelName: model.id,
  };
}

function resolveModel(settings: TranslateSettings): Model<Api> {
  const trimmedModelName = settings.modelName.trim();

  if (!trimmedModelName) {
    throw new Error('Model name is required.');
  }

  if (settings.providerId === OPENAI_COMPATIBLE_PROVIDER_ID) {
    const baseUrl = settings.apiBaseUrl.trim();
    if (!baseUrl) {
      throw new Error('OpenAI-compatible provider requires an API Base URL.');
    }

    return {
      id: trimmedModelName,
      name: `${trimmedModelName} (OpenAI-compatible)`,
      api: 'openai-completions',
      provider: OPENAI_COMPATIBLE_PROVIDER_ID,
      baseUrl,
      reasoning: false,
      input: ['text'],
      cost: {
        input: 0,
        output: 0,
        cacheRead: 0,
        cacheWrite: 0,
      },
      contextWindow: 128000,
      maxTokens: 8192,
      compat: {
        supportsDeveloperRole: false,
        supportsReasoningEffort: false,
      },
    };
  }

  if (!isKnownPiProvider(settings.providerId)) {
    throw new Error(`Unsupported provider "${settings.providerId}".`);
  }

  const matchedModel = getModels(settings.providerId).find(
    (model) => model.id === trimmedModelName,
  );

  if (!matchedModel) {
    throw new Error(
      `Model "${trimmedModelName}" is not available for provider "${getProviderLabel(settings.providerId)}".`,
    );
  }

  return matchedModel;
}

function resolveApiKey(settings: TranslateSettings): string {
  const trimmedToken = settings.llmTokenKey.trim();
  if (trimmedToken) {
    return trimmedToken;
  }

  if (isTokenOptional(settings.providerId)) {
    return 'dummy';
  }

  return '';
}
