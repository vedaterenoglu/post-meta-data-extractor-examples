# My Blog Studio (TanStack Start + Solid)

A styled publishing dashboard example that lets you upload a Markdown file, extract post metadata, review/edit fields, and submit through a mock publish flow.

## Preview

![My Blog Studio - New post upload UI](./docs/new-post-upload-ui.png)

## What this project includes

- One page app route at `/` with a responsive dashboard layout
- Markdown upload (drag-and-drop or file picker)
- Metadata extraction with `post-meta-extractor`
- AI-enhanced description and tags via OpenAI (optional)
- Manual edits for title, slug, description, tags, aliases, and publish settings
- Step-by-step extraction/publish status modals
- Mock submit endpoint with validation and normalization

## Tech stack

- TanStack Start + TanStack Router (Solid)
- SolidJS
- TailwindCSS v4 (plus custom CSS theme)
- `post-meta-extractor`
- `@tanstack/ai` + `@tanstack/ai-openai`
- Zod

## Project structure

- `src/routes/index.tsx`: dashboard UI and client-side workflow
- `src/routes/api/-post-meta.functions.ts`: server functions for extraction + mock submit
- `src/components/publish-post-modal.tsx`: reusable progress modal
- `src/styles.css`: visual design system and component styling
- `docs/new-post-upload-ui.png`: README preview screenshot

## Getting started

1. Install dependencies:

```bash
npm install
```

2. Create environment file:

```bash
cp .env.example .env
```

3. Set environment values:

- `OPENAI_API_KEY`: required for AI-assisted description/tag generation
- `OPENAI_MODEL`: optional (default: `gpt-4o-mini`)

4. Run development server:

```bash
npm run dev
```

App runs on `http://localhost:3000` by default (or next available port if 3000 is in use).

## Build and run production

```bash
npm run build
npm run start
```

## Server function behavior

### `extractMeta`

- Validates input: `{ markdown, sourceSlug? }`
- Runs deterministic extraction first
- If `OPENAI_API_KEY` is set, tries AI-enhanced extraction for description and tags
- Falls back safely when AI is unavailable/fails and returns warnings

### `submitPostMock`

- Validates payload with Zod
- Normalizes slug/tags/aliases to canonical kebab-case values
- Returns a mock success response:

```json
{
  "ok": true,
  "postId": "post_<timestamp>",
  "slug": "<normalized-slug>",
  "savedAt": "<ISO timestamp>"
}
```

## Current scope / limitations

- Example implementation only (no real auth, DB, or object storage)
- Sidebar links are UI-only placeholders
- Publish action is mock mode for local workflow testing
