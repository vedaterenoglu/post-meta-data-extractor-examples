# TanStack Start React - Post Meta Extractor Example

Single-page TanStack Start (React) app that lets you upload a markdown post, auto-populate metadata, review/edit fields, and run a mock publish flow.

## App Screenshot

![New post upload UI](docs/images/app-screenshot.png)

## Current App Behavior

- Route scope: only `/` is implemented.
- Upload flow: accepts a single `.md` file via drag-and-drop or file picker.
- Rejection behavior: non-`.md` files show an error modal.
- Extraction flow: opens a progress modal and fills:
  - title
  - slug
  - aliases
  - thumbnail URL
  - published date
  - published flag
  - description
  - tags
- Manual override behavior:
  - if you edit slug, aliases, description, or tags, those edited fields are not overwritten by later extraction.
- Submit flow:
  - submit button is disabled until required fields are present (`markdown`, `title`, `slug`, `publishedAt`, at least one tag, at least one alias).
  - submit runs `submitPostMock` and shows publish progress in a modal.
  - success shows a confirmation banner with the normalized generated slug.

## Server Functions

`src/routes/api/-post-meta.functions.ts`

- `extractMeta`:
  - validates input with Zod (`markdown` required, max 200000 chars).
  - always runs deterministic extraction with `extractPostMeta`.
  - if `OPENAI_API_KEY` exists, also runs AI-assisted extraction (`extractPostMetaWithAI`) using the OpenAI chat API and strict JSON response parsing.
  - if AI fails or key is missing, deterministic metadata is still returned with warnings.
- `submitPostMock`:
  - validates required fields with Zod.
  - normalizes slug, tags, aliases (`lowercase`, kebab-like, deduplicated).
  - rejects invalid date/empty normalized values.
  - returns a mock payload (`ok`, `postId`, `slug`, `savedAt`), with no persistence layer.

## Environment Variables

Copy `.env.example`:

```bash
cp .env.example .env
```

Variables used by the app:

```bash
OPENAI_API_KEY=
OPENAI_MODEL=gpt-4o-mini
```

If `OPENAI_API_KEY` is not set, AI extraction is skipped and deterministic extraction still works.

## Tech Stack

- TanStack Start + TanStack Router
- React 19
- shadcn/ui + Tailwind CSS v4
- `post-meta-extractor@0.2.0-beta.2`
- OpenAI Node SDK
- Zod

## Run Locally

```bash
npm install
npm run dev
```

Local URL:

- [http://localhost:3000](http://localhost:3000)

## Scripts

- `npm run dev` - start Vite dev server on port `3000`
- `npm run build` - build for production
- `npm run preview` - preview production build
- `npm run test` - run Vitest
- `npm run lint` - run ESLint
- `npm run format` - check formatting with Prettier
- `npm run check` - run Prettier write + ESLint fix

## Notes

- The UI contains a text note about requiring Clerk `admin` role, but no Clerk/auth enforcement is implemented in this example.
