# post-meta-data-extractor-examples

Monorepo containing framework examples that use `post-meta-extractor`.

## Workspace Layout

- `nextjs-react` - Next.js + React example
- `nuxt-vue` - Nuxt + Vue example
- `tanstack-start-react` - TanStack Start + React example
- `tanstack-start-solid` - TanStack Start + Solid example

## Install

From repo root:

```bash
npm install
```

## Run Commands From Root

| App | Dev | Build | Lint |
| --- | --- | --- | --- |
| nextjs-react | `npm run dev:nextjs` | `npm run build:nextjs` | `npm run lint:nextjs` |
| nuxt-vue | `npm run dev:nuxt` | `npm run build:nuxt` | N/A |
| tanstack-start-react | `npm run dev:tanstack-react` | `npm run build:tanstack-react` | `npm run lint:tanstack-react` |
| tanstack-start-solid | `npm run dev:tanstack-solid` | `npm run build:tanstack-solid` | `npm run lint:tanstack-solid` |

Aggregate helpers:

- `npm run lint:all`
- `npm run build:all`

## GitHub Bootstrap (First Push)

```bash
git init -b main
git add .
git commit -m "chore: initialize monorepo workspace"
git remote add origin <YOUR_GITHUB_REPO_URL>
git push -u origin main
```
