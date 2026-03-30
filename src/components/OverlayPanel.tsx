import './OverlayPanel.css';

import { getProviderLabel, type BrowserProviderId } from '@/src/lib/provider-catalog';

interface OverlayPanelProps {
  providerId: BrowserProviderId;
  targetLanguage: string;
  apiBaseUrl: string;
  modelName: string;
  translationConcurrency: number;
  tokenState: 'configured' | 'optional' | 'missing';
  pageTitle: string;
  pageUrl: string;
  status: string;
  translating: boolean;
  onClose: () => void;
  onOpenSettings: () => void | Promise<void>;
  onTranslatePage: () => void | Promise<void>;
  onStopTranslation: () => void | Promise<void>;
}

export function OverlayPanel({
  providerId,
  targetLanguage,
  apiBaseUrl,
  modelName,
  translationConcurrency,
  tokenState,
  pageTitle,
  pageUrl,
  status,
  translating,
  onClose,
  onOpenSettings,
  onTranslatePage,
  onStopTranslation,
}: OverlayPanelProps) {
  const hostname = getHostname(pageUrl);
  const providerLabel = getProviderLabel(providerId);

  return (
    <section className="overlay-card">
      <header className="overlay-head">
        <div>
          <span className="overlay-eyebrow">Translate Extension</span>
          <h2>页面翻译面板</h2>
        </div>
        <button className="overlay-close" type="button" onClick={onClose} aria-label="关闭面板">
          ×
        </button>
      </header>

      <div className="overlay-badges">
        <span className="overlay-badge">Provider {providerLabel}</span>
        <span className="overlay-badge">目标语言 {targetLanguage}</span>
        <span className="overlay-badge">模型 {modelName || '未配置'}</span>
        <span className="overlay-badge">并发 {translationConcurrency}</span>
        <span className={`overlay-badge ${tokenStateClassName(tokenState)}`}>
          {getTokenStateLabel(tokenState)}
        </span>
      </div>

      <section className="overlay-section">
        <h3>当前页面</h3>
        <p>{pageTitle || '未识别页面标题'}</p>
        <span className="overlay-host">{hostname || pageUrl}</span>
      </section>

      <section className="overlay-section">
        <h3>当前模型配置</h3>
        <p>{providerLabel}</p>
        <span className="overlay-host">{getConfigHost(apiBaseUrl) || apiBaseUrl || '未配置 API Base URL'}</span>
      </section>

      {translating ? (
        <p className="overlay-note">翻译过程中可以直接关闭面板，后台任务会继续执行，并监听后续滚动加载的新内容。</p>
      ) : null}

      {status ? <div className="overlay-status">{status}</div> : null}

      <div className="overlay-actions">
        <button className="overlay-secondary" type="button" onClick={onOpenSettings}>
          打开设置
        </button>
        {translating ? (
          <button className="overlay-secondary" type="button" onClick={onStopTranslation}>
            停止翻译
          </button>
        ) : (
          <button className="overlay-secondary" type="button" onClick={onTranslatePage}>
            翻译本页
          </button>
        )}
        <button className="overlay-primary" type="button" onClick={onClose}>
          关闭
        </button>
      </div>
    </section>
  );
}

function getHostname(pageUrl: string): string {
  try {
    return new URL(pageUrl).hostname;
  } catch {
    return '';
  }
}

function getConfigHost(apiBaseUrl: string): string {
  try {
    const url = new URL(apiBaseUrl);
    return `${url.hostname}${url.pathname === '/' ? '' : url.pathname}`;
  } catch {
    return '';
  }
}

function getTokenStateLabel(tokenState: OverlayPanelProps['tokenState']): string {
  switch (tokenState) {
    case 'configured':
      return 'Token 已配置';
    case 'optional':
      return 'Token 可选';
    case 'missing':
      return 'Token 未配置';
  }
}

function tokenStateClassName(tokenState: OverlayPanelProps['tokenState']): string {
  switch (tokenState) {
    case 'configured':
      return 'is-ready';
    case 'optional':
      return 'is-optional';
    case 'missing':
      return 'is-missing';
  }
}
