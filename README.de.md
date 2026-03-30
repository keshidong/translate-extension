# Translate Extension Starter

Sprache: [English](README.md) | [简体中文](README.zh-CN.md) | [日本語](README.ja.md) | [Español](README.es.md) | [Français](README.fr.md) | Deutsch

Ein Starter-Projekt für eine Browser-Erweiterung zur Seitenübersetzung, aufgebaut mit `WXT + React + TypeScript`.

Dieses Projekt injiziert ein Übersetzungs-Overlay direkt in die aktuelle Seite, nutzt einen Background-Service-Worker für Modellaufrufe und unterstützt mehrere LLM-Provider über `pi-ai`.

## Funktionen

- Seitenübersetzung über das Erweiterungssymbol
- Overlay-Panel im Content Script statt im nativen Browser-Popup
- Konfiguration für mehrere Provider und Modelle
- Unterstützung für `OpenAI-Compatible`-Endpoints mit lokalen oder selbst gehosteten Modellen
- Einstellungen für Zielsprache, Modell, API-Key, Base URL und Parallelität
- Inline-Einfügung der übersetzten Blöcke neben dem Originalinhalt
- Unterstützung für dynamische Inhalte, Lazy Loading und Infinite Scroll
- Speicherung der Einstellungen in `browser.storage.local`

## Verfügbare Provider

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

## Tech-Stack

- `WXT`
- `React`
- `TypeScript`
- `@mariozechner/pi-ai`

## Schnellstart

```bash
npm install
npm run dev
```

Produktions-Build:

```bash
npm run build
```

Weitere nützliche Befehle:

```bash
npm run dev:firefox
npm run build:firefox
npm run zip
npm run zip:firefox
npm run typecheck
```

Der Chrome-Build wird nach `.output/chrome-mv3/` geschrieben.

## Verwendung

### 1. Erweiterung konfigurieren

Öffne die Einstellungsseite und konfiguriere:

- Provider
- Zielsprache
- Modellname
- API Base URL für `OpenAI-Compatible`
- API-Key oder Bearer-Token, falls erforderlich
- Übersetzungs-Parallelität

Nach dem Speichern liest der Background diese Werte ein und verwendet sie beim Klick auf das Erweiterungssymbol.

### 2. Übersetzungspanel öffnen

Klicke auf einer beliebigen Webseite auf das Erweiterungssymbol.

Dieses Projekt verwendet nicht das native Browser-Popup, sondern injiziert ein Übersetzungspanel direkt in die aktuelle Seite.

### 3. Aktuelle Seite übersetzen

Im Panel:

- auf `Translate Page` klicken
- warten, bis die Block-für-Block-Übersetzungen inline erscheinen
- weiter scrollen, wenn die Seite zusätzliche Inhalte nachlädt

Solange eine Übersetzungssitzung aktiv ist, beobachtet die Erweiterung weiterhin neue DOM-Inhalte und übersetzt auch nachgeladene Abschnitte.

### 4. Übersetzung stoppen

Klicke auf `Stop Translation`, um laufende Requests abzubrechen und die Beobachtung dynamischer Inhalte zu beenden.

## Aktuelles Übersetzungsverhalten

- Übersetzungsziele werden aus blockartigen Elementen wie Absätzen, Listeneinträgen, Überschriften, Blockquotes, `pre` und Tabellenzellen gesammelt.
- `br`-Grenzen werden bei der Textextraktion als Absatztrenner behandelt.
- Navigation, Header, Footer, Formulare und ähnliche Hilfsbereiche werden übersprungen.
- Der übersetzte Text wird direkt nach dem Originalblock eingefügt.
- Wiederholte oder unveränderte Blöcke werden innerhalb derselben Sitzung nicht erneut übersetzt.

## Projektstruktur

```text
entrypoints/
  background.ts      Background-Service-Worker
  content.tsx        Content Script und Inline-Overlay-Logik
  options/           Einstiegspunkt der Einstellungsseite

src/
  components/        React-Komponenten
  lib/
    messages.ts      gemeinsame Nachrichtenverträge
    provider-catalog.ts
    providers.ts
    translation.ts   Übersetzungslogik

public/icons/        Erweiterungssymbole
```

## Anpassungspunkte

- `entrypoints/background.ts`
  Verarbeitet Toolbar-Klicks, Laden von Einstellungen und Nachrichtenrouting.
- `entrypoints/content.tsx`
  Verantwortlich für Seitenscan, dynamische DOM-Beobachtung und Einfügen der Übersetzungen.
- `src/lib/translation.ts`
  Definiert Prompts und die eigentlichen Modellaufrufe.
- `src/lib/provider-catalog.ts`
  Steuert die in der Einstellungsseite sichtbaren Provider.

## Hinweise

- Dieses Projekt ist weiterhin ein Starter und kein vollständig ausgereiftes Store-Produkt.
- API-Keys werden aktuell in `browser.storage.local` gespeichert.
- `OpenAI-Compatible` kann auf Ollama, LM Studio, vLLM, OneAPI oder einen eigenen Proxy zeigen.

## License

Ergänze die Lizenz, die zu deinem Veröffentlichungsmodell passt.
