import { NextResponse } from "next/server"
import { z } from "zod"

export const runtime = "nodejs"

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
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "")
}

function normalizeList(values: string[]): string[] {
  return [
    ...new Set(
      values
        .map((value) =>
          value
            .toLowerCase()
            .trim()
            .replace(/[^a-z0-9]+/g, "-")
            .replace(/^-+|-+$/g, ""),
        )
        .filter(Boolean),
    ),
  ]
}

function badRequest(message: string) {
  return NextResponse.json({ ok: false, message }, { status: 400 })
}

export async function POST(request: Request) {
  try {
    const body = submitPostBodySchema.parse(await request.json())

    const canonicalSlug = normalizeSlug(body.slug)
    if (!canonicalSlug) {
      return badRequest("Slug normalization produced an empty value.")
    }

    const publishedDate = new Date(body.publishedAt)
    if (Number.isNaN(publishedDate.getTime())) {
      return badRequest("Published date is invalid.")
    }

    const normalizedTags = normalizeList(body.tags)
    const normalizedAliases = normalizeList(body.aliases)

    if (normalizedTags.length === 0) {
      return badRequest("At least one valid tag is required.")
    }

    if (normalizedAliases.length === 0) {
      return badRequest("At least one valid alias is required.")
    }

    return NextResponse.json({
      ok: true as const,
      postId: `post_${Date.now()}`,
      slug: canonicalSlug,
      savedAt: new Date().toISOString(),
    })
  } catch (error) {
    if (error instanceof z.ZodError) {
      return badRequest(error.issues[0]?.message ?? "Payload validation failed.")
    }

    return badRequest("Unexpected submit error.")
  }
}
