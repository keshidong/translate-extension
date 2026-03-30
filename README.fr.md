# Translate Extension Starter

Langue: [English](README.md) | [简体中文](README.zh-CN.md) | [日本語](README.ja.md) | [Español](README.es.md) | Français | [Deutsch](README.de.md)

Un starter d'extension de navigateur pour la traduction de pages, construit avec `WXT + React + TypeScript`.

Ce projet injecte un panneau de traduction directement dans la page courante, utilise un background service worker pour les appels modèle, et prend en charge plusieurs fournisseurs LLM via `pi-ai`.

## Fonctionnalités

- Traduction de page déclenchée depuis l'icône de l'extension
- Panneau superposé rendu par le content script au lieu du popup natif du navigateur
- Configuration multi-provider et multi-modèle
- Support des endpoints `OpenAI-Compatible` pour des modèles locaux ou auto-hébergés
- Réglages de langue cible, modèle, clé API, base URL et concurrence
- Insertion inline des blocs traduits à côté du contenu original
- Support du contenu dynamique, du lazy loading et de l'infinite scroll
- Paramètres persistés dans `browser.storage.local`

## Providers disponibles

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

## Stack technique

- `WXT`
- `React`
- `TypeScript`
- `@mariozechner/pi-ai`

## Démarrage rapide

```bash
npm install
npm run dev
```

Build de production :

```bash
npm run build
```

Autres commandes utiles :

```bash
npm run dev:firefox
npm run build:firefox
npm run zip
npm run zip:firefox
npm run typecheck
```

La sortie Chrome est générée dans `.output/chrome-mv3/`.

## Utilisation

### 1. Configurer l'extension

Ouvrez la page d'options puis configurez :

- le provider
- la langue cible
- le nom du modèle
- l'API Base URL pour `OpenAI-Compatible`
- la clé API ou le bearer token si nécessaire
- la concurrence de traduction

Après enregistrement, ces paramètres seront relus par le background lorsque vous cliquerez sur l'icône de l'extension.

### 2. Ouvrir le panneau de traduction

Cliquez sur l'icône de l'extension sur n'importe quelle page.

Le projet n'utilise pas le popup natif du navigateur. Il injecte un panneau de traduction directement dans la page courante.

### 3. Traduire la page

Dans le panneau :

- cliquez sur `Translate Page`
- attendez l'insertion inline des traductions bloc par bloc
- continuez à faire défiler si la page charge davantage de contenu

Tant qu'une session de traduction est active, l'extension continue de surveiller le DOM et peut traduire le contenu chargé dynamiquement.

### 4. Arrêter la traduction

Cliquez sur `Stop Translation` pour annuler les requêtes en cours et arrêter la surveillance du contenu dynamique.

## Comportement actuel

- Les cibles de traduction sont collectées depuis des éléments de type bloc comme les paragraphes, listes, titres, blockquotes, `pre` et cellules de tableau.
- Les balises `br` sont traitées comme des séparateurs de paragraphe lors de l'extraction du texte.
- Les zones de navigation, d'en-tête, de pied de page et les formulaires sont ignorés.
- Le texte traduit est inséré juste après le bloc d'origine.
- Les blocs répétés ou inchangés ne sont pas retraduits pendant la même session.

## Structure du projet

```text
entrypoints/
  background.ts      background service worker
  content.tsx        content script et logique d'overlay inline
  options/           entrée de la page d'options

src/
  components/        composants React
  lib/
    messages.ts      contrats de messages partagés
    provider-catalog.ts
    providers.ts
    translation.ts   logique de traduction

public/icons/        icônes de l'extension
```

## Personnalisation

- `entrypoints/background.ts`
  Gère les clics de barre d'outils, le chargement des paramètres et le routage des messages.
- `entrypoints/content.tsx`
  Gère le scan de page, l'observation dynamique du DOM et l'insertion des traductions.
- `src/lib/translation.ts`
  Définit les prompts et la manière d'appeler les modèles.
- `src/lib/provider-catalog.ts`
  Contrôle les providers affichés dans la page d'options.

## Notes

- Ce projet reste un starter, pas encore un produit final prêt pour un store.
- Les clés API sont actuellement stockées dans `browser.storage.local`.
- `OpenAI-Compatible` peut pointer vers Ollama, LM Studio, vLLM, OneAPI ou votre propre proxy.

## License

Ajoutez la licence adaptée à votre mode de distribution.
