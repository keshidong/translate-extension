# Translate Extension Starter

语言: [English](README.md) | 简体中文 | [日本語](README.ja.md) | [Español](README.es.md) | [Français](README.fr.md) | [Deutsch](README.de.md)

一个基于 `WXT + React + TypeScript` 的页面翻译浏览器扩展脚手架。

这个项目提供了一个注入到当前网页中的翻译面板，使用 background service worker 负责模型请求，并通过 `pi-ai` 接入多个 LLM provider。

## 功能特性

- 通过扩展图标触发整页翻译
- 使用 content script 渲染页面内浮层，而不是浏览器原生 popup
- 支持多 provider、多模型配置
- 支持 `OpenAI-Compatible` 接口，便于接本地或自托管模型
- 支持目标语言、模型、API Key、Base URL、并发数配置
- 将译文以内联方式插入到原文旁边
- 支持懒加载和无限滚动页面的动态内容翻译
- 设置保存在 `browser.storage.local`

## 当前支持的 Provider

当前界面内置了以下选项：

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

## 技术栈

- `WXT`
- `React`
- `TypeScript`
- `@mariozechner/pi-ai`

## 快速开始

```bash
npm install
npm run dev
```

生产构建：

```bash
npm run build
```

其他常用命令：

```bash
npm run dev:firefox
npm run build:firefox
npm run zip
npm run zip:firefox
npm run typecheck
```

Chrome 构建产物默认输出到 `.output/chrome-mv3/`。

## 使用方式

### 1. 配置扩展

打开设置页，填写或调整：

- provider
- 目标语言
- 模型名称
- `OpenAI-Compatible` 使用的 API Base URL
- 必要时填写 API Key 或 Bearer Token
- 翻译并发数

保存后，background 会读取这些配置，并在点击扩展图标时传给页面中的翻译面板。

### 2. 打开翻译面板

在任意网页点击扩展图标。

这个项目不会使用浏览器原生 popup，而是把翻译面板直接注入到当前网页中。

### 3. 翻译当前页面

在面板中：

- 点击 `翻译本页`
- 等待按块翻译的结果以内联形式插入页面
- 如果页面会继续滚动加载内容，可以继续滚动

当翻译任务处于运行中时，扩展会继续监听新插入的内容，因此懒加载出来的区域也会被补充翻译。

### 4. 停止翻译

如果需要结束当前请求并停止监听动态内容，点击面板中的 `停止翻译`。

## 当前翻译行为

- 翻译目标会从段落、列表项、标题、引用块、`pre`、表格单元格等块级内容中收集。
- 在文本提取阶段，`br` 会被当作段落分隔符。
- 导航、页眉、页脚、表单等功能性区域会被跳过。
- 译文会插入在原块元素后面。
- 同一轮翻译中，重复内容或未变化内容不会重复翻译。

## 项目结构

```text
entrypoints/
  background.ts      后台 service worker
  content.tsx        content script 与页面内翻译浮层
  options/           设置页入口

src/
  components/        React UI 组件
  lib/
    messages.ts      共享消息协议
    provider-catalog.ts
    providers.ts
    translation.ts   翻译请求逻辑

public/icons/        扩展图标
```

## 可扩展点

你通常会改这几个地方：

- `entrypoints/background.ts`
  处理工具栏点击、设置读取和消息路由。
- `entrypoints/content.tsx`
  处理页面扫描、动态 DOM 监听和译文插入。
- `src/lib/translation.ts`
  定义提示词和实际模型调用方式。
- `src/lib/provider-catalog.ts`
  控制设置页里展示哪些 provider。

## 说明

- 这个项目目前更偏脚手架，而不是已经打磨完成的商店发布版本。
- API Key 现在保存在 `browser.storage.local`。
- `OpenAI-Compatible` 可以接 Ollama、LM Studio、vLLM、OneAPI 或你自己的代理服务。

## License

请根据你的分发方式补充合适的许可证。
