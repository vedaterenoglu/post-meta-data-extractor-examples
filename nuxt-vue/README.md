# Nuxt Vue - Post Metadata Extractor Example

This project is a Nuxt 4 + Vue 3 example app for uploading a markdown post, extracting metadata, reviewing/editing fields, and sending a mock publish request.

## UI Snapshot

![Nuxt Vue app snapshot](docs/images/app-snapshot.png)

## What This App Does

- Uses a single page (`/`) with a "New post upload" form.
- Accepts `.md` files via drag and drop or file picker.
- Auto-runs metadata extraction on file load using `post-meta-extractor`.
- Tries AI-assisted description/tag generation with OpenAI.
- Falls back to deterministic extraction if AI is unavailable or fails.
- Preserves manual edits for slug, aliases, description, and tags.
- Submits to a mock API (`/api/submit-post`) that validates and normalizes input.
- Shows extraction and publish progress in modal step lists.

## Tech Stack

- Nuxt `4.3.1`
- Vue `3.5.x`
- Nitro server routes
- Bootstrap `5.3.x`
- `post-meta-extractor` `0.2.0-beta.2`
- OpenAI Node SDK `6.25.x`
- Zod `4.x`

## Environment Variables

Copy the example file and fill in values:

```bash
cp .env.example .env
```

- `OPENAI_API_KEY` (optional, but required for AI description/tag generation)
- `OPENAI_MODEL` (optional, defaults to `gpt-4o-mini`)

If `OPENAI_API_KEY` is missing, extraction still works with deterministic logic and returns AI warnings.

## Install and Run

```bash
npm install
npm run dev
```

Local dev server runs with Nuxt defaults (typically `http://localhost:3000`).

## Available Scripts

- `npm run dev` - start development server
- `npm run build` - build for production
- `npm run preview` - preview production build
- `npm run generate` - generate static output

## API Contracts

### `POST /api/extract-meta`

Request body:

```json
{
  "markdown": "string (1..200000 chars)",
  "sourceSlug": "string (optional)"
}
```

Response shape:

```json
{
  "meta": {
    "title": "string | null",
    "description": "string | null",
    "date": "string | null",
    "dateValue": "number",
    "slug": "string",
    "aliases": ["string"],
    "thumbnailUrl": "string | null",
    "tags": ["string"],
    "published": "boolean | null"
  },
  "ai": {
    "status": "success | failed",
    "attempts": "number",
    "warnings": ["string"],
    "provider": "openai (optional)"
  },
  "warnings": ["string"]
}
```

Notes:

- AI output is validated (`description` max 180 chars, up to 12 tags).
- Tags are normalized to lowercase slug-like values and deduplicated.

### `POST /api/submit-post`

Validates incoming data with Zod and normalizes slug/tags/aliases.

Required fields:

- `title`, `slug`, `publishedAt`, `published`, `tags`, `aliases`, `markdown`

Optional nullable fields:

- `description`, `thumbnailUrl`

Success response:

```json
{
  "ok": true,
  "postId": "post_<timestamp>",
  "slug": "normalized-slug",
  "savedAt": "ISO date string"
}
```

This endpoint is mock-only and does not persist data.

## Current Limitations

- No authentication/authorization enforcement (UI text mentions Clerk role, but no auth integration exists in code).
- No database/storage layer.
- No automated tests configured in this project.
