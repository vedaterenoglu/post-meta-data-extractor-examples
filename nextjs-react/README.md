# Post Metadata Extractor (Next.js + React)

Single-page Next.js App Router demo for uploading markdown, extracting blog metadata, reviewing/editing fields, and submitting through a mock backend.

## UI Snapshot

![Current app UI](docs/images/app-snapshot.png)

## Current behavior

- Only one UI route: `/`
- Accepts one `.md` file via drag-drop or file picker
- Reads markdown client-side, then calls `/api/extract-meta`
- Auto-fills title, slug, aliases, thumbnail URL, published date/status, description, and tags
- Preserves manual edits for slug, aliases, description, and tags (they are not overwritten after user edits)
- Submit sends form data to `/api/submit-post`
- Submit endpoint validates payload and returns a mock success response (no persistence)

## Stack

- Next.js `16.1.6` (App Router)
- React `19.2.3`
- TypeScript (strict mode)
- Tailwind CSS v4 + `shadcn/ui` components
- `post-meta-extractor@0.2.0-beta.2`
- OpenAI Node SDK `^6.25.0`
- Zod validation

## Environment variables

Use `.env` (already gitignored):

```bash
cp .env.example .env
```

```bash
OPENAI_API_KEY=your_key_here
OPENAI_MODEL=gpt-4o-mini
```

Notes:

- `OPENAI_MODEL` is optional; defaults to `gpt-4o-mini`.
- If `OPENAI_API_KEY` is missing or AI extraction fails, the app falls back to deterministic extraction and returns warnings.

## Local development

1. Install dependencies:

```bash
npm install
```

2. Configure env vars (see above).

3. Start the app:

```bash
npm run dev
```

Open [http://localhost:3000](http://localhost:3000).

## Scripts

```bash
npm run dev
npm run build
npm run start
npm run lint
```

## API routes

### `POST /api/extract-meta`

Request body:

```json
{
  "markdown": "string (required, min 1, max 200000 chars)",
  "sourceSlug": "string (optional)"
}
```

Behavior:

- Uses `extractPostMeta` for deterministic parsing.
- Tries `extractPostMetaWithAI` through OpenAI for description and tags.
- Returns deterministic data even when AI fails.
- Returns `400` on invalid request payload.

Response shape:

```json
{
  "meta": {},
  "ai": {
    "status": "success | failed",
    "attempts": 1,
    "warnings": [],
    "provider": "openai"
  },
  "warnings": []
}
```

`attempts` is numeric and can vary based on retries.

### `POST /api/submit-post`

Validates:

- `title`, `slug`, `publishedAt`, `markdown` are required
- `tags` and `aliases` must each contain at least one non-empty value
- `published` must be boolean

Behavior:

- Normalizes slug/tags/aliases to lowercase kebab-case
- Validates `publishedAt` as a valid date
- Returns mock response only (no database, no file storage)

Success response:

```json
{
  "ok": true,
  "postId": "post_...",
  "slug": "normalized-slug",
  "savedAt": "ISO timestamp"
}
```

## Limitations

- No real authentication/authorization enforced in code (UI text mentions Clerk role, but there is no Clerk integration here).
- No backend persistence for submitted posts.
- No markdown upload to storage; upload step is simulated in the client modal.
