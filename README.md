# Translate Extension Starter

Language: English | [简体中文](README.zh-CN.md) | [日本語](README.ja.md) | [Español](README.es.md) | [Français](README.fr.md) | [Deutsch](README.de.md)

A browser extension starter for page translation workflows built with `WXT + React + TypeScript`.

This project provides a configurable translation overlay that runs inside the current page, uses a background service worker for provider calls, and supports multiple LLM providers through `pi-ai`.

## Features

- Page translation triggered from the extension action button
- Overlay panel rendered by the content script instead of the browser's native popup
- Multi-provider model configuration
- OpenAI-compatible endpoint support for local or self-hosted models
- Target language, model, API key, base URL, and concurrency settings
- Inline translated blocks inserted next to the original content
- Dynamic content support for lazy-loaded or infinite-scroll pages
- Settings persisted in `browser.storage.local`

## Supported Providers

The current UI includes these provider options:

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

## Tech Stack

- `WXT`
- `React`
- `TypeScript`
- `@mariozechner/pi-ai`

## Quick Start

```bash
npm install
npm run dev
```

For a production build:

```bash
npm run build
```

Other useful commands:

```bash
npm run dev:firefox
npm run build:firefox
npm run zip
npm run zip:firefox
npm run typecheck
```

The Chrome build output is written to `.output/chrome-mv3/`.

## How To Use

### 1. Configure the extension

Open the options page and set:

- provider
- target language
- model name
- API base URL for `OpenAI-Compatible`
- API key or bearer token when required
- translation concurrency

Save the settings. They will be loaded by the background worker and reused when you click the extension icon.

### 2. Open the translation panel

Click the extension icon on any page.

The extension does not use the browser's default popup. Instead, it injects a translation overlay into the current webpage.

### 3. Translate the current page

In the overlay panel:

- click `Translate Page`
- wait for block-by-block translation to appear inline
- keep scrolling if the page loads more content dynamically

The extension keeps listening for newly inserted content while a translation run is active, so lazy-loaded sections can also be translated.

### 4. Stop the translation run

Click `Stop Translation` in the overlay if you want to stop current requests and end dynamic-content monitoring.

## Current Translation Behavior

- Translation targets are collected from block-like elements such as paragraphs, list items, headings, blockquotes, `pre`, and table cells.
- `br` boundaries are treated as paragraph separators during text extraction.
- Navigation, headers, footers, forms, and similar utility containers are skipped.
- Translated text is inserted inline after the original block.
- Repeated or unchanged blocks are not translated again during the same run.

## Project Structure

```text
entrypoints/
  background.ts      background service worker
  content.tsx        content script and inline overlay logic
  options/           options page entry

src/
  components/        React UI components
  lib/
    messages.ts      shared message contracts
    provider-catalog.ts
    providers.ts
    translation.ts   translation request logic

public/icons/        extension icons
```

## Customization

The main extension points are:

- `entrypoints/background.ts`
  Handles toolbar clicks, settings loading, and request routing.
- `entrypoints/content.tsx`
  Handles page scanning, dynamic DOM observation, and inline translation rendering.
- `src/lib/translation.ts`
  Defines how prompts are built and how provider calls are executed.
- `src/lib/provider-catalog.ts`
  Controls the provider list shown in the options page.

## Notes

- This project is a starter, not a polished store-ready product.
- API keys are currently stored in `browser.storage.local`.
- For `OpenAI-Compatible`, the base URL can point to tools such as Ollama, LM Studio, vLLM, OneAPI, or your own proxy.

## License

Add the license that matches your intended distribution model.
