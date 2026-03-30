# Translate Extension Starter

Idioma: [English](README.md) | [简体中文](README.zh-CN.md) | [日本語](README.ja.md) | Español | [Français](README.fr.md) | [Deutsch](README.de.md)

Un proyecto base para una extensión de navegador orientada a traducción de páginas, construido con `WXT + React + TypeScript`.

Este proyecto inyecta un panel de traducción dentro de la página actual, usa un background service worker para las llamadas al modelo y soporta varios proveedores LLM mediante `pi-ai`.

## Características

- Traducción de página activada desde el icono de la extensión
- Panel superpuesto renderizado por el content script en lugar del popup nativo del navegador
- Configuración de múltiples proveedores y modelos
- Soporte para endpoints `OpenAI-Compatible` con modelos locales o autoalojados
- Configuración de idioma objetivo, modelo, API key, base URL y concurrencia
- Inserción inline de los bloques traducidos junto al contenido original
- Soporte para contenido dinámico, carga diferida e infinite scroll
- Persistencia de ajustes en `browser.storage.local`

## Proveedores disponibles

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

## Stack técnico

- `WXT`
- `React`
- `TypeScript`
- `@mariozechner/pi-ai`

## Inicio rápido

```bash
npm install
npm run dev
```

Build de producción:

```bash
npm run build
```

Otros comandos útiles:

```bash
npm run dev:firefox
npm run build:firefox
npm run zip
npm run zip:firefox
npm run typecheck
```

La salida de Chrome se genera en `.output/chrome-mv3/`.

## Cómo usarlo

### 1. Configurar la extensión

Abre la página de opciones y configura:

- provider
- idioma objetivo
- nombre del modelo
- API Base URL para `OpenAI-Compatible`
- API key o bearer token cuando sea necesario
- concurrencia de traducción

Después de guardar, el background reutilizará esta configuración cuando hagas clic en el icono de la extensión.

### 2. Abrir el panel de traducción

Haz clic en el icono de la extensión en cualquier página.

El proyecto no usa el popup nativo del navegador. En su lugar, inyecta un panel de traducción dentro de la página actual.

### 3. Traducir la página

En el panel:

- haz clic en `Translate Page`
- espera a que aparezcan las traducciones inline por bloques
- sigue desplazándote si la página carga contenido nuevo

Mientras la traducción siga activa, la extensión continuará observando el DOM para traducir el contenido que se cargue después.

### 4. Detener la traducción

Haz clic en `Stop Translation` para cancelar las solicitudes activas y detener la observación de contenido dinámico.

## Comportamiento actual de traducción

- Los objetivos de traducción se extraen de elementos tipo bloque como párrafos, listas, encabezados, blockquotes, `pre` y celdas de tabla.
- Los saltos `br` se tratan como separadores de párrafo durante la extracción de texto.
- Se omiten navegación, encabezados, pies de página, formularios y contenedores similares.
- El texto traducido se inserta justo después del bloque original.
- Los bloques repetidos o sin cambios no se vuelven a traducir durante la misma ejecución.

## Estructura del proyecto

```text
entrypoints/
  background.ts      background service worker
  content.tsx        content script y lógica del overlay inline
  options/           entrada de la página de opciones

src/
  components/        componentes React
  lib/
    messages.ts      contratos de mensajes compartidos
    provider-catalog.ts
    providers.ts
    translation.ts   lógica de traducción

public/icons/        iconos de la extensión
```

## Personalización

- `entrypoints/background.ts`
  Gestiona clics en la barra, lectura de ajustes y enrutamiento de mensajes.
- `entrypoints/content.tsx`
  Gestiona el escaneo de la página, la observación dinámica del DOM y la inserción de traducciones.
- `src/lib/translation.ts`
  Define los prompts y la forma de llamar a los modelos.
- `src/lib/provider-catalog.ts`
  Controla los proveedores que aparecen en la página de opciones.

## Notas

- Este proyecto sigue siendo un starter, no un producto final listo para publicar.
- Las API keys se guardan actualmente en `browser.storage.local`.
- `OpenAI-Compatible` puede apuntar a Ollama, LM Studio, vLLM, OneAPI o a tu propio proxy.

## License

Añade la licencia que encaje con tu forma de distribución.
