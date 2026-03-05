import OpenAI from 'openai'
import { createServerFn } from '@tanstack/react-start'
import { extractPostMeta, extractPostMetaWithAI } from 'post-meta-extractor'
import { z } from 'zod'

const extractMetaSchema = z.object({
  markdown: z.string().min(1).max(200_000),
  sourceSlug: z.string().trim().min(1).optional(),
})

const submitPostSchema = z.object({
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

const aiOutputSchema = z.object({
  description: z.string().trim().max(180).nullable(),
  tags: z.array(z.string().trim().min(1)).max(12),
})

function unwrapJsonCodeFence(raw: string): string {
  const trimmed = raw.trim()
  if (!trimmed.startsWith('```')) {
    return trimmed
  }
  const withoutStart = trimmed.replace(/^```(?:json)?\s*/i, '')
  return withoutStart.replace(/\s*```$/, '').trim()
}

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

export const extractMeta = createServerFn({ method: 'POST' })
  .inputValidator(extractMetaSchema)
  .handler(async ({ data }) => {
    const input = data as z.infer<typeof extractMetaSchema>

    const deterministic = extractPostMeta({
      markdown: input.markdown,
      sourceSlug: input.sourceSlug,
    })

    const apiKey = process.env.OPENAI_API_KEY
    const model = process.env.OPENAI_MODEL ?? 'gpt-4o-mini'

    if (!apiKey) {
      return {
        meta: deterministic,
        ai: {
          status: 'failed' as const,
          attempts: 1,
          warnings: ['OPENAI_API_KEY is missing. AI extraction skipped.'],
          provider: 'openai',
        },
        warnings: ['OPENAI_API_KEY is missing. AI extraction skipped.'],
      }
    }

    try {
      const client = new OpenAI({ apiKey })

      const result = await extractPostMetaWithAI(
        {
          markdown: input.markdown,
          sourceSlug: input.sourceSlug,
        },
        {
          ai: {
            maxRetries: 2,
            adapter: {
              name: 'openai',
              generate: async ({ system, user, schema }) => {
                const completion = await client.chat.completions.create({
                  model,
                  temperature: 0.2,
                  response_format: { type: 'json_object' },
                  messages: [
                    { role: 'system', content: system },
                    {
                      role: 'user',
                      content: `${user}\n\nReturn strict JSON for schema: ${JSON.stringify(schema)}`,
                    },
                  ],
                })

                const text = completion.choices[0]?.message?.content
                if (!text) {
                  throw new Error('AI extraction failed: empty model output')
                }

                const parsed = JSON.parse(unwrapJsonCodeFence(text)) as unknown
                const validated = aiOutputSchema.parse(parsed)

                return {
                  description:
                    validated.description && validated.description.trim().length > 0
                      ? validated.description.trim()
                      : null,
                  tags: normalizeList(validated.tags),
                }
              },
            },
          },
        },
      )

      return {
        meta: result,
        ai: result.ai,
        warnings: result.ai.warnings,
      }
    } catch (error) {
      const message = error instanceof Error ? error.message : 'AI extraction failed'

      return {
        meta: deterministic,
        ai: {
          status: 'failed' as const,
          attempts: 1,
          warnings: [message],
          provider: 'openai',
        },
        warnings: [message],
      }
    }
  })

export const submitPostMock = createServerFn({ method: 'POST' })
  .inputValidator(submitPostSchema)
  .handler(async ({ data }) => {
    const input = data as z.infer<typeof submitPostSchema>

    const canonicalSlug = normalizeSlug(input.slug)
    if (!canonicalSlug) {
      throw new Error('Slug normalization produced an empty value.')
    }

    const publishedDate = new Date(input.publishedAt)
    if (Number.isNaN(publishedDate.getTime())) {
      throw new Error('Published date is invalid.')
    }

    const normalizedTags = normalizeList(input.tags)
    const normalizedAliases = normalizeList(input.aliases)

    if (normalizedTags.length === 0) {
      throw new Error('At least one valid tag is required.')
    }

    if (normalizedAliases.length === 0) {
      throw new Error('At least one valid alias is required.')
    }

    return {
      ok: true as const,
      postId: `post_${Date.now()}`,
      slug: canonicalSlug,
      savedAt: new Date().toISOString(),
    }
  })
