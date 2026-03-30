# Translate Extension Starter

言語: [English](README.md) | [简体中文](README.zh-CN.md) | 日本語 | [Español](README.es.md) | [Français](README.fr.md) | [Deutsch](README.de.md)

`WXT + React + TypeScript` で構築された、ページ翻訳向けブラウザー拡張のスタータープロジェクトです。

このプロジェクトは、現在のページ内に翻訳オーバーレイを挿入し、background service worker でモデル呼び出しを処理し、`pi-ai` 経由で複数の LLM provider を利用できます。

## 主な機能

- 拡張機能アイコンからページ翻訳を開始
- ブラウザー標準 popup ではなく、content script でページ内オーバーレイを描画
- 複数 provider / モデルの設定
- ローカルまたはセルフホスト環境向けの `OpenAI-Compatible` エンドポイント対応
- 対象言語、モデル、API キー、Base URL、同時実行数を設定可能
- 翻訳結果を元テキストの近くにインライン挿入
- 遅延読み込みや無限スクロールの動的コンテンツに対応
- 設定は `browser.storage.local` に保存

## 現在の Provider 一覧

- OpenAI
- Anthropic
- Google Gemini
- Groq
- Cerebras
- xAI
- OpenRouter
- Mistral
- MiniMax
- MiniMax CN
- zAI
- HuggingFace
- Vercel AI Gateway
- OpenCode Zen
- OpenCode Go
- Kimi For Coding
- OpenAI-Compatible

## 技術スタック

- `WXT`
- `React`
- `TypeScript`
- `@mariozechner/pi-ai`

## クイックスタート

```bash
npm install
npm run dev
```

本番ビルド:

```bash
npm run build
```

その他のコマンド:

```bash
npm run dev:firefox
npm run build:firefox
npm run zip
npm run zip:firefox
npm run typecheck
```

Chrome 向けビルド成果物は `.output/chrome-mv3/` に出力されます。

## 使い方

### 1. 拡張機能を設定する

オプションページで以下を設定します。

- provider
- 対象言語
- モデル名
- `OpenAI-Compatible` 用の API Base URL
- 必要に応じた API キーまたは Bearer Token
- 翻訳の同時実行数

保存すると、background が設定を読み込み、拡張機能アイコンを押したときにページ内パネルへ渡します。

### 2. 翻訳パネルを開く

任意のページで拡張機能アイコンをクリックします。

このプロジェクトではブラウザー標準 popup は使わず、翻訳パネルを現在のページ内に直接挿入します。

### 3. ページを翻訳する

パネルで以下を実行します。

- `Translate Page` をクリック
- ブロック単位の翻訳結果がインライン表示されるのを待つ
- ページが追加コンテンツを読み込む場合は、そのままスクロールする

翻訳実行中は新しく挿入された内容も監視するため、遅延読み込みされた領域も追加で翻訳されます。

### 4. 翻訳を停止する

現在のリクエストと動的コンテンツ監視を止めたい場合は、`Stop Translation` をクリックします。

## 現在の翻訳動作

- 翻訳対象は段落、リスト項目、見出し、引用、`pre`、表セルなどのブロックから収集されます。
- テキスト抽出時に `br` は段落区切りとして扱われます。
- ナビゲーション、ヘッダー、フッター、フォームなどの補助領域は除外されます。
- 翻訳結果は元のブロックの直後に挿入されます。
- 同一実行中に重複または未変更のブロックは再翻訳されません。

## プロジェクト構成

```text
entrypoints/
  background.ts      background service worker
  content.tsx        content script とインラインオーバーレイ
  options/           オプションページのエントリ

src/
  components/        React UI コンポーネント
  lib/
    messages.ts      共有メッセージ契約
    provider-catalog.ts
    providers.ts
    translation.ts   翻訳処理ロジック

public/icons/        拡張機能アイコン
```

## カスタマイズポイント

- `entrypoints/background.ts`
  ツールバークリック、設定読み込み、メッセージルーティングを処理します。
- `entrypoints/content.tsx`
  ページ走査、動的 DOM 監視、翻訳結果の挿入を担当します。
- `src/lib/translation.ts`
  プロンプト構築と provider 呼び出しの実装です。
- `src/lib/provider-catalog.ts`
  オプション画面に表示する provider 一覧を管理します。

## 補足

- このプロジェクトは完成品ではなく、スターター寄りの構成です。
- API キーは現在 `browser.storage.local` に保存されます。
- `OpenAI-Compatible` は Ollama、LM Studio、vLLM、OneAPI、独自プロキシなどに接続できます。

## License

配布方法に合わせて適切なライセンスを追加してください。
