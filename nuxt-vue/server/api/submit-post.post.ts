import { z } from 'zod'

const submitPostBodySchema = z.object({
  title: z.string().trim().min(1),
  slug: z.string().trim().min(1),
  description: z.string().trim().nullable().optional(),
  thumbnailUrl: z.string().trim().nullable().optional(),
  publishedAt: z.string().trim().min(1),
  published: z.boolean(),
  tags: z.array(z.string().trim().min(1)).min(1),
  aliases: z.array(z.string().trim().min(1)).min(1),
  markdown: z.string().trim().min(1),
})

function normalizeSlug(input: string): string {
  return input
    .toLowerCase()
    .trim()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '')
}

function normalizeList(values: string[]): string[] {
  return [
    ...new Set(
      values
        .map((value) =>
          value
            .toLowerCase()
            .trim()
            .replace(/[^a-z0-9]+/g, '-')
            .replace(/^-+|-+$/g, ''),
        )
        .filter(Boolean),
    ),
  ]
}

export default defineEventHandler(async (event) => {
  const body = submitPostBodySchema.parse(await readBody(event))

  const canonicalSlug = normalizeSlug(body.slug)
  if (!canonicalSlug) {
    throw createError({
      statusCode: 400,
      statusMessage: 'Slug normalization produced an empty value.',
    })
  }

  const dateValue = new Date(body.publishedAt)
  if (Number.isNaN(dateValue.getTime())) {
    throw createError({
      statusCode: 400,
      statusMessage: 'Published date is invalid.',
    })
  }

  const normalizedTags = normalizeList(body.tags)
  const normalizedAliases = normalizeList(body.aliases)

  if (normalizedTags.length === 0) {
    throw createError({
      statusCode: 400,
      statusMessage: 'At least one valid tag is required.',
    })
  }

  if (normalizedAliases.length === 0) {
    throw createError({
      statusCode: 400,
      statusMessage: 'At least one valid alias is required.',
    })
  }

  return {
    ok: true as const,
    postId: `post_${Date.now()}`,
    slug: canonicalSlug,
    savedAt: new Date().toISOString(),
  }
})
