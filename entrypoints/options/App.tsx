import { useEffect, useState } from 'react';

import { SettingsForm } from '@/src/components/SettingsForm';
import {
  DEFAULT_SETTINGS,
  type SettingsResponse,
  type TranslateSettings,
} from '@/src/lib/messages';

function App() {
  const [settings, setSettings] = useState<TranslateSettings>(DEFAULT_SETTINGS);
  const [saving, setSaving] = useState(false);
  const [message, setMessage] = useState(
    '这里配置 provider、模型、目标语言、Token 和接口并发。点击插件图标后，页面右上角面板会按这些默认值执行整页翻译。',
  );

  useEffect(() => {
    void loadSettings();
  }, []);

  const loadSettings = async () => {
    const response = (await browser.runtime.sendMessage({
      type: 'settings:get',
    })) as SettingsResponse;

    setSettings(response.settings);
  };

  const saveSettings = async () => {
    setSaving(true);

    try {
      const response = (await browser.runtime.sendMessage({
        type: 'settings:update',
        payload: settings,
      })) as SettingsResponse;

      setSettings(response.settings);
      setMessage('设置已保存。下次点击插件图标时，页面右上角会使用最新配置和并发数。');
    } finally {
      setSaving(false);
    }
  };

  return (
    <main className="shell options-shell">
      <header className="hero">
        <span className="eyebrow">Extension Settings</span>
        <h1>翻译插件设置</h1>
        <p>
          这个页面现在支持多 provider、多模型、目标语言、接口并发配置，并通过 pi-ai 统一调用。工具栏点击事件已经不再使用浏览器原生 popup。
        </p>
      </header>

      <div className="message-bar">{message}</div>

      <section className="panel">
        <div className="panel-head">
          <div>
            <h2>基础配置</h2>
            <span>保存后由 background 读取，并在点击插件图标时传给页面里的 content script 面板</span>
          </div>
        </div>

        <SettingsForm
          settings={settings}
          busy={saving}
          saveLabel="Save Extension Defaults"
          onChange={setSettings}
          onSave={saveSettings}
        />
      </section>

      <section className="panel">
        <div className="panel-head">
          <div>
            <h2>当前行为</h2>
            <span>这三个点已经接通。</span>
          </div>
        </div>

        <ul className="caption-list">
          <li>
            <strong>设置页保存 provider、模型、目标语言、Token Key 和接口并发</strong>
            配置通过 background 写入 <code>browser.storage.local</code>，避免把敏感 Token 同步出去。
          </li>
          <li>
            <strong>点击插件图标不再打开浏览器原生 popup</strong>
            background 监听工具栏点击，然后把当前设置发给页面里的 content script。
          </li>
          <li>
            <strong>右上角面板渲染在 content script 中</strong>
            面板会展示当前页面的选中文本、provider、模型，并且可以直接触发翻译请求。
          </li>
        </ul>
      </section>
    </main>
  );
}

export default App;
