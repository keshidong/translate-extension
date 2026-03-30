export const OPENAI_COMPATIBLE_PROVIDER_ID = 'openai-compatible';

export const BROWSER_PROVIDER_OPTIONS = [
  { value: 'openai', label: 'OpenAI' },
  { value: 'anthropic', label: 'Anthropic' },
  { value: 'google', label: 'Google Gemini' },
  { value: 'groq', label: 'Groq' },
  { value: 'cerebras', label: 'Cerebras' },
  { value: 'xai', label: 'xAI' },
  { value: 'openrouter', label: 'OpenRouter' },
  { value: 'mistral', label: 'Mistral' },
  { value: 'minimax', label: 'MiniMax' },
  { value: 'minimax-cn', label: 'MiniMax CN' },
  { value: 'zai', label: 'zAI' },
  { value: 'huggingface', label: 'HuggingFace' },
  { value: 'vercel-ai-gateway', label: 'Vercel AI Gateway' },
  { value: 'opencode', label: 'OpenCode Zen' },
  { value: 'opencode-go', label: 'OpenCode Go' },
  { value: 'kimi-coding', label: 'Kimi For Coding' },
  { value: OPENAI_COMPATIBLE_PROVIDER_ID, label: 'OpenAI-Compatible' },
] as const;

export type BrowserProviderId = (typeof BROWSER_PROVIDER_OPTIONS)[number]['value'];

const PROVIDER_LABEL_MAP = new Map(
  BROWSER_PROVIDER_OPTIONS.map((provider) => [provider.value, provider.label]),
);

export function getProviderLabel(providerId: BrowserProviderId): string {
  return PROVIDER_LABEL_MAP.get(providerId) ?? providerId;
}

export function requiresCustomBaseUrl(providerId: BrowserProviderId): boolean {
  return providerId === OPENAI_COMPATIBLE_PROVIDER_ID;
}

export function isTokenOptional(providerId: BrowserProviderId): boolean {
  return providerId === OPENAI_COMPATIBLE_PROVIDER_ID;
}

