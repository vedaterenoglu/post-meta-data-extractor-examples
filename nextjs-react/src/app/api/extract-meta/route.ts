import { NextResponse } from "next/server"
import OpenAI from "openai"
import { extractPostMeta, extractPostMetaWithAI } from "post-meta-extractor"
import { z } from "zod"

export const runtime = "nodejs"

const extractMetaBodySchema = z.object({
  markdown: z.string().min(1).max(200_000),
  sourceSlug: z.string().trim().min(1).optional(),
})

const aiOutputSchema = z.object({
  description: z.string().trim().max(180).nullable(),
  tags: z.array(z.string().trim().min(1)).max(12),
})

function unwrapJsonCodeFence(raw: string): string {
  const trimmed = raw.trim()
  if (!trimmed.startsWith("```")) {
    return trimmed
  }

  const withoutStart = trimmed.replace(/^```(?:json)?\s*/i, "")
  return withoutStart.replace(/\s*```$/, "").trim()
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

function toMessage(error: unknown): string {
  if (error instanceof Error) {
    return error.message
  }
  return "AI extraction failed"
}

export async function POST(request: Request) {
  try {
    const body = extractMetaBodySchema.parse(await request.json())

    const deterministic = extractPostMeta({
      markdown: body.markdown,
      sourceSlug: body.sourceSlug,
    })

    const apiKey = process.env.OPENAI_API_KEY
    const model = process.env.OPENAI_MODEL ?? "gpt-4o-mini"

    if (!apiKey) {
      return NextResponse.json({
        meta: deterministic,
        ai: {
          status: "failed" as const,
          attempts: 1,
          warnings: ["OPENAI_API_KEY is missing. AI extraction skipped."],
          provider: "openai",
        },
        warnings: ["OPENAI_API_KEY is missing. AI extraction skipped."],
      })
    }

    try {
      const client = new OpenAI({ apiKey })

      const result = await extractPostMetaWithAI(
        {
          markdown: body.markdown,
          sourceSlug: body.sourceSlug,
        },
        {
          ai: {
            maxRetries: 2,
            adapter: {
              name: "openai",
              generate: async ({ system, user, schema }) => {
                const completion = await client.chat.completions.create({
                  model,
                  temperature: 0.2,
                  response_format: { type: "json_object" },
                  messages: [
                    { role: "system", content: system },
                    {
                      role: "user",
                      content: `${user}\n\nReturn strict JSON for schema: ${JSON.stringify(schema)}`,
                    },
                  ],
                })

                const text = completion.choices[0]?.message?.content
                if (!text) {
                  throw new Error("AI extraction failed: empty model output")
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

      return NextResponse.json({
        meta: result,
        ai: result.ai,
        warnings: result.ai.warnings,
      })
    } catch (error) {
      const message = toMessage(error)
      return NextResponse.json({
        meta: deterministic,
        ai: {
          status: "failed" as const,
          attempts: 1,
          warnings: [message],
          provider: "openai",
        },
        warnings: [message],
      })
    }
  } catch (error) {
    const message = error instanceof z.ZodError ? error.issues[0]?.message : toMessage(error)
    return NextResponse.json(
      {
        meta: null,
        ai: {
          status: "failed" as const,
          attempts: 1,
          warnings: [message],
          provider: "openai",
        },
        warnings: [message],
      },
      { status: 400 },
    )
  }
}
