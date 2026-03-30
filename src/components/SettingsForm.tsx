import './SettingsForm.css';

import type { TranslateSettings } from '@/src/lib/messages';
import {
  MAX_TRANSLATION_CONCURRENCY,
  MIN_TRANSLATION_CONCURRENCY,
  normalizeTranslationConcurrency,
} from '@/src/lib/messages';
import {
  BROWSER_PROVIDER_OPTIONS,
  requiresCustomBaseUrl,
  type BrowserProviderId,
} from '@/src/lib/provider-catalog';
import {
  getDefaultModelName,
  getProviderModelSuggestions,
} from '@/src/lib/providers';

const LANGUAGE_OPTIONS = [
  { value: 'zh-CN', label: '简体中文' },
  { value: 'en', label: 'English' },
  { value: 'ja', label: '日本語' },
  { value: 'ko', label: '한국어' },
  { value: 'fr', label: 'Français' },
  { value: 'de', label: 'Deutsch' },
  { value: 'es', label: 'Español' },
];

interface SettingsFormProps {
  settings: TranslateSettings;
  busy?: boolean;
  saveLabel?: string;
  onChange: (settings: TranslateSettings) => void;
  onSave?: () => void | Promise<void>;
}

export function SettingsForm({
  settings,
  busy = false,
  saveLabel = 'Save settings',
  onChange,
  onSave,
}: SettingsFormProps) {
  const suggestedModels = getProviderModelSuggestions(settings.providerId);
  const modelSuggestionsId = `provider-models-${settings.providerId}`;
  const needsBaseUrl = requiresCustomBaseUrl(settings.providerId);

  const updateSetting = <K extends keyof TranslateSettings>(
    key: K,
    value: TranslateSettings[K],
  ) => {
    onChange({
      ...settings,
      [key]: value,
    });
  };

  const updateProvider = (providerId: BrowserProviderId) => {
    const nextSuggestions = getProviderModelSuggestions(providerId);
    const currentModelStillValid =
      nextSuggestions.length === 0 ||
      nextSuggestions.some((model) => model.id === settings.modelName);

    onChange({
      ...settings,
      providerId,
      modelName: currentModelStillValid
        ? settings.modelName
        : getDefaultModelName(providerId),
    });
  };

  return (
    <section className="settings-card">
      <div className="settings-grid">
        <label className="field-label">
          <span>模型提供商</span>
          <select
            value={settings.providerId}
            onChange={(event) => updateProvider(event.target.value as BrowserProviderId)}
          >
            {BROWSER_PROVIDER_OPTIONS.map((option) => (
              <option key={option.value} value={option.value}>
                {option.label}
              </option>
            ))}
          </select>
          <small className="field-help">
            这里保留浏览器扩展里比较容易直连的提供商，排除了 Bedrock 和 OAuth 登录型 provider。
          </small>
        </label>

        <label className="field-label">
          <span>目标语言</span>
          <select
            value={settings.targetLanguage}
            onChange={(event) => updateSetting('targetLanguage', event.target.value)}
          >
            {LANGUAGE_OPTIONS.map((option) => (
              <option key={option.value} value={option.value}>
                {option.label}
              </option>
            ))}
          </select>
          <small className="field-help">
            点击插件图标时，页面右上角面板会以这个语言作为默认翻译目标。
          </small>
        </label>

        <label className="field-label settings-grid-full">
          <span>模型名称</span>
          <input
            className="field-input"
            type="text"
            autoComplete="off"
            list={suggestedModels.length > 0 ? modelSuggestionsId : undefined}
            placeholder={
              suggestedModels.length > 0
                ? '从 provider 内置模型里选择，或直接输入模型 ID'
                : '输入兼容模型名称，例如 llama3.1:8b 或 qwen2.5:14b'
            }
            value={settings.modelName}
            onChange={(event) => updateSetting('modelName', event.target.value)}
          />
          {suggestedModels.length > 0 ? (
            <datalist id={modelSuggestionsId}>
              {suggestedModels.map((model) => (
                <option key={model.id} value={model.id}>
                  {model.label}
                </option>
              ))}
            </datalist>
          ) : null}
          <small className="field-help">
            内置 provider 会给出 pi-ai 已知模型建议；自定义 OpenAI-compatible 则允许你直接输入任意模型名。
          </small>
        </label>

        <label className="field-label settings-grid-full">
          <span>API Base URL</span>
          <input
            className="field-input"
            type="url"
            autoComplete="off"
            placeholder={
              needsBaseUrl
                ? 'http://localhost:11434/v1 或你的兼容接口地址'
                : '内置 provider 不需要这个字段'
            }
            value={settings.apiBaseUrl}
            disabled={!needsBaseUrl}
            onChange={(event) => updateSetting('apiBaseUrl', event.target.value)}
          />
          <small className="field-help">
            {needsBaseUrl
              ? '仅 OpenAI-compatible provider 使用，例如 Ollama、LM Studio、vLLM、OneAPI 或你自己的代理。'
              : '当前 provider 使用 pi-ai 内置的官方端点，这个字段不会参与请求。'}
          </small>
        </label>

        <label className="field-label settings-grid-full">
          <span>大模型 Token Key</span>
          <input
            className="field-input"
            type="password"
            autoComplete="new-password"
            placeholder={needsBaseUrl ? '兼容接口可留空，或填 Bearer Token' : '输入当前 provider 的 API Key'}
            value={settings.llmTokenKey}
            onChange={(event) => updateSetting('llmTokenKey', event.target.value)}
          />
          <small className="field-help">
            当前示例保存在 <code>browser.storage.local</code>。OpenAI-compatible 接口允许无 Token 直连本地模型，其它 provider 一般需要 Key。
          </small>
        </label>

        <label className="field-label">
          <span>接口并发</span>
          <input
            className="field-input"
            type="number"
            min={MIN_TRANSLATION_CONCURRENCY}
            max={MAX_TRANSLATION_CONCURRENCY}
            step={1}
            value={settings.translationConcurrency}
            onChange={(event) =>
              updateSetting(
                'translationConcurrency',
                normalizeTranslationConcurrency(event.target.value),
              )
            }
          />
          <small className="field-help">
            整页翻译时最多同时发起多少个段落请求。默认 5，建议保持在 {MIN_TRANSLATION_CONCURRENCY} 到 {MAX_TRANSLATION_CONCURRENCY} 之间。
          </small>
        </label>
      </div>

      {onSave ? (
        <button className="primary-button settings-save" type="button" disabled={busy} onClick={onSave}>
          {busy ? 'Saving...' : saveLabel}
        </button>
      ) : null}
    </section>
  );
}
