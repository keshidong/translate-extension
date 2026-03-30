import { getModels } from '@mariozechner/pi-ai';

import {
  BROWSER_PROVIDER_OPTIONS,
  OPENAI_COMPATIBLE_PROVIDER_ID,
  type BrowserProviderId,
} from '@/src/lib/provider-catalog';

interface ProviderModelSuggestion {
  id: string;
  label: string;
}

export type SupportedPiProviderId = Exclude<
  BrowserProviderId,
  typeof OPENAI_COMPATIBLE_PROVIDER_ID
>;

const KNOWN_BROWSER_PROVIDER_IDS = BROWSER_PROVIDER_OPTIONS
  .map((provider) => provider.value)
  .filter((providerId): providerId is SupportedPiProviderId =>
    providerId !== OPENAI_COMPATIBLE_PROVIDER_ID,
  );

const MODEL_SUGGESTION_MAP = new Map<SupportedPiProviderId, ProviderModelSuggestion[]>(
  KNOWN_BROWSER_PROVIDER_IDS.map((providerId) => [
    providerId,
    getModels(providerId).map((model) => ({
      id: model.id,
      label: `${model.name} (${model.id})`,
    })),
  ]),
);

export function getProviderModelSuggestions(
  providerId: BrowserProviderId,
): ProviderModelSuggestion[] {
  if (providerId === OPENAI_COMPATIBLE_PROVIDER_ID) {
    return [];
  }

  return MODEL_SUGGESTION_MAP.get(providerId as SupportedPiProviderId) ?? [];
}

export function getDefaultModelName(providerId: BrowserProviderId): string {
  if (providerId === OPENAI_COMPATIBLE_PROVIDER_ID) {
    return '';
  }

  return getProviderModelSuggestions(providerId)[0]?.id ?? '';
}

export function isKnownPiProvider(providerId: BrowserProviderId): providerId is SupportedPiProviderId {
  return providerId !== OPENAI_COMPATIBLE_PROVIDER_ID;
}
