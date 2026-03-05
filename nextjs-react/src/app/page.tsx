"use client"

import { type ChangeEvent, type DragEvent, useMemo, useRef, useState } from "react"
import { LogOut, Menu } from "lucide-react"

import { PublishPostModal, type PublishStep } from "@/components/publish-post-modal"
import { Badge } from "@/components/ui/badge"
import { Button } from "@/components/ui/button"
import { Card, CardContent } from "@/components/ui/card"
import { Checkbox } from "@/components/ui/checkbox"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"
import { Textarea } from "@/components/ui/textarea"
import { cn } from "@/lib/utils"

type ExtractMetaResponse = {
  meta: {
    title: string | null
    description: string | null
    date: string | null
    dateValue: number
    slug: string
    aliases: string[]
    thumbnailUrl: string | null
    tags: string[]
    published: boolean | null
  }
  ai: {
    status: "success" | "failed"
    attempts: number
    warnings: string[]
    provider?: string
  }
  warnings: string[]
}

type SubmitPostResponse = {
  ok: true
  postId: string
  slug: string
  savedAt: string
}

function formatTodayYmd() {
  return new Date().toISOString().slice(0, 10)
}

function parseCommaSeparated(text: string): string[] {
  return text
    .split(",")
    .map((value) => value.trim())
    .filter(Boolean)
}

export default function HomePage() {
  const [isMenuOpen, setIsMenuOpen] = useState(false)

  const [markdown, setMarkdown] = useState("")
  const [title, setTitle] = useState("")
  const [slug, setSlug] = useState("")
  const [description, setDescription] = useState("")
  const [thumbnailUrl, setThumbnailUrl] = useState("")
  const [publishedAt, setPublishedAt] = useState(formatTodayYmd())
  const [published, setPublished] = useState(true)
  const [tagsText, setTagsText] = useState("")
  const [aliasesText, setAliasesText] = useState("")

  const [isSlugEdited, setIsSlugEdited] = useState(false)
  const [isAliasesEdited, setIsAliasesEdited] = useState(false)
  const [isDescriptionEdited, setIsDescriptionEdited] = useState(false)
  const [isTagsEdited, setIsTagsEdited] = useState(false)

  const [isDragOver, setIsDragOver] = useState(false)

  const [isExtractionModalOpen, setIsExtractionModalOpen] = useState(false)
  const [extractionSteps, setExtractionSteps] = useState<PublishStep[]>([])

  const [isSubmitModalOpen, setIsSubmitModalOpen] = useState(false)
  const [submitSteps, setSubmitSteps] = useState<PublishStep[]>([])
  const [isSubmitting, setIsSubmitting] = useState(false)
  const [submitted, setSubmitted] = useState(false)
  const [submittedSlug, setSubmittedSlug] = useState("")

  const hiddenFileInputRef = useRef<HTMLInputElement | null>(null)

  const tags = useMemo(() => parseCommaSeparated(tagsText), [tagsText])
  const aliases = useMemo(() => parseCommaSeparated(aliasesText), [aliasesText])

  const isExtracting = useMemo(
    () => extractionSteps.some((step) => step.status === "running"),
    [extractionSteps],
  )

  const isSubmitDisabled =
    !markdown.trim() ||
    !title.trim() ||
    !slug.trim() ||
    !publishedAt.trim() ||
    tags.length === 0 ||
    aliases.length === 0

  const appendExtractionStep = (step: PublishStep) => {
    setExtractionSteps((prev) => [...prev, step])
  }

  const updateLastExtractionStep = (step: PublishStep) => {
    setExtractionSteps((prev) =>
      prev.map((item, index) => (index === prev.length - 1 ? step : item)),
    )
  }

  const appendSubmitStep = (step: PublishStep) => {
    setSubmitSteps((prev) => [...prev, step])
  }

  const updateLastSubmitStep = (step: PublishStep) => {
    setSubmitSteps((prev) =>
      prev.map((item, index) => (index === prev.length - 1 ? step : item)),
    )
  }

  const applyMarkdownExtraction = async (content: string) => {
    setExtractionSteps([])
    setIsExtractionModalOpen(true)

    appendExtractionStep({
      status: "running",
      message: "Extracting title...",
    })

    try {
      const response = await fetch("/api/extract-meta", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          markdown: content,
          sourceSlug: slug.trim() || undefined,
        }),
      })

      const extraction = (await response.json()) as ExtractMetaResponse

      if (!response.ok) {
        throw new Error(extraction.warnings?.[0] ?? "Metadata extraction failed")
      }

      if (extraction.meta.title) {
        setTitle(extraction.meta.title)
        updateLastExtractionStep({
          status: "success",
          message: "Title extracted",
          detail: extraction.meta.title,
        })
      } else {
        updateLastExtractionStep({
          status: "warning",
          message: "Title was not found in markdown",
        })
      }

      appendExtractionStep({
        status: "running",
        message: "Computing slug and aliases...",
      })

      if (!isSlugEdited) {
        setSlug(extraction.meta.slug)
      }

      const extractedAliases = extraction.meta.aliases.join(", ")
      if (!isAliasesEdited) {
        setAliasesText(extractedAliases || extraction.meta.slug)
      }

      updateLastExtractionStep({
        status: "success",
        message: "Slug & aliases computed",
        detail: extraction.meta.slug,
      })

      appendExtractionStep({
        status: "running",
        message: "Extracting thumbnail URL...",
      })

      if (extraction.meta.thumbnailUrl) {
        setThumbnailUrl(extraction.meta.thumbnailUrl)
        updateLastExtractionStep({
          status: "success",
          message: "Thumbnail URL extracted",
        })
      } else {
        updateLastExtractionStep({
          status: "warning",
          message: "No image found. Thumbnail is optional.",
        })
      }

      if (extraction.meta.date) {
        setPublishedAt(extraction.meta.date.slice(0, 10))
      }

      if (typeof extraction.meta.published === "boolean") {
        setPublished(extraction.meta.published)
      }

      appendExtractionStep({ status: "separator" })

      appendExtractionStep({
        status: "running",
        message: "Creating description...",
      })

      if (!isDescriptionEdited) {
        setDescription(extraction.meta.description ?? "")
      }

      if (extraction.meta.description) {
        updateLastExtractionStep({
          status: "success",
          message: "Description created",
          detail:
            extraction.meta.description.length > 90
              ? `${extraction.meta.description.slice(0, 90)}...`
              : extraction.meta.description,
        })
      } else {
        updateLastExtractionStep({
          status: extraction.ai.status === "failed" ? "error" : "warning",
          message:
            extraction.ai.status === "failed"
              ? "Description generation failed"
              : "Description is empty",
          detail: extraction.warnings[0],
        })
      }

      appendExtractionStep({
        status: "running",
        message: "Creating tags...",
      })

      if (!isTagsEdited) {
        setTagsText(extraction.meta.tags.join(", "))
      }

      if (extraction.meta.tags.length > 0) {
        updateLastExtractionStep({
          status: "success",
          message: "Tags created",
          detail: extraction.meta.tags.join(", "),
        })
      } else {
        updateLastExtractionStep({
          status: extraction.ai.status === "failed" ? "error" : "warning",
          message:
            extraction.ai.status === "failed"
              ? "Tag generation failed"
              : "No tags were generated",
          detail: extraction.warnings[0],
        })
      }
    } catch (error) {
      updateLastExtractionStep({
        status: "error",
        message: "Metadata extraction failed",
        detail: error instanceof Error ? error.message : "Unknown error",
      })

      appendExtractionStep({
        status: "error",
        message: "Please fill fields manually and continue",
      })
    }
  }

  const processMarkdownFile = (file: File) => {
    if (!file.name.endsWith(".md")) {
      setSubmitSteps([{ status: "error", message: "Only .md files are allowed" }])
      setIsSubmitModalOpen(true)
      return
    }

    const reader = new FileReader()
    reader.onload = (event) => {
      const content = event.target?.result
      if (typeof content !== "string") {
        return
      }
      setMarkdown(content)
      void applyMarkdownExtraction(content)
    }

    reader.onerror = () => {
      setSubmitSteps([{ status: "error", message: "Failed to read markdown file" }])
      setIsSubmitModalOpen(true)
    }

    reader.readAsText(file)
  }

  const onFileChange = (event: ChangeEvent<HTMLInputElement>) => {
    const file = event.target.files?.[0]
    if (!file) {
      return
    }
    processMarkdownFile(file)
  }

  const onDrop = (event: DragEvent<HTMLDivElement>) => {
    event.preventDefault()
    setIsDragOver(false)
    const file = event.dataTransfer.files?.[0]
    if (!file) {
      return
    }
    processMarkdownFile(file)
  }

  const onSubmit = async () => {
    setIsSubmitting(true)
    setSubmitted(false)
    setSubmitSteps([])
    setIsSubmitModalOpen(true)

    appendSubmitStep({ status: "running", message: "Saving metadata..." })

    try {
      const response = await fetch("/api/submit-post", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          title: title.trim(),
          slug: slug.trim(),
          description: description.trim() || null,
          thumbnailUrl: thumbnailUrl.trim() || null,
          publishedAt,
          published,
          tags,
          aliases,
          markdown,
        }),
      })

      const result = (await response.json()) as SubmitPostResponse & {
        message?: string
      }

      if (!response.ok) {
        throw new Error(result.message ?? "Submit failed")
      }

      updateLastSubmitStep({ status: "success", message: "Metadata saved" })

      appendSubmitStep({ status: "running", message: "Uploading markdown..." })

      updateLastSubmitStep({ status: "success", message: "Markdown uploaded" })

      setSubmittedSlug(result.slug)
      setSubmitted(true)
    } catch (error) {
      updateLastSubmitStep({
        status: "error",
        message: "Submit failed",
        detail: error instanceof Error ? error.message : "Unknown error",
      })
    } finally {
      setIsSubmitting(false)
    }
  }

  return (
    <div className="min-h-screen bg-[radial-gradient(circle_at_top,_#1e293b,_#030712_55%)] text-slate-100">
      <header className="sticky top-0 z-20 border-b border-white/10 bg-slate-950/80 backdrop-blur-sm">
        <div className="mx-auto flex w-full max-w-7xl items-center gap-2 px-4 py-3 sm:px-6">
          <Button
            variant="outline"
            size="icon"
            className="border-white/30 bg-transparent text-slate-100 hover:bg-white/10 hover:text-slate-100 lg:hidden"
            onClick={() => setIsMenuOpen((prev) => !prev)}
            aria-label="Open menu"
          >
            <Menu className="size-4" />
          </Button>
          <h1 className="text-xl font-semibold tracking-tight">My Blog</h1>
          <Button
            variant="outline"
            size="sm"
            className="ml-auto border-white/30 bg-transparent text-slate-100 hover:bg-white/10 hover:text-slate-100"
          >
            Intro video
          </Button>
        </div>
      </header>

      <div className="mx-auto grid w-full max-w-7xl gap-4 px-4 py-4 sm:px-6 lg:grid-cols-[280px_1fr]">
        <aside className={cn("lg:block", isMenuOpen ? "block" : "hidden lg:block")}>
          <Card className="rounded-2xl border-white/10 bg-slate-900/80">
            <CardContent className="space-y-4 p-4">
              <h2 className="text-xs font-semibold tracking-[0.12em] text-slate-400 uppercase">
                Navigation
              </h2>

              <nav className="space-y-1">
                {["Home", "About", "Services", "Blog", "Contact"].map((item) => (
                  <a
                    key={item}
                    href="#"
                    className="block rounded-md px-3 py-2 text-base text-slate-200 transition hover:bg-white/10"
                  >
                    {item}
                  </a>
                ))}

                <div className="my-2 border-t border-white/10" />

                <a
                  href="#"
                  className="block rounded-md px-3 py-2 text-base text-slate-200 transition hover:bg-white/10"
                >
                  Settings
                </a>
                <a
                  href="#"
                  className="block rounded-md bg-cyan-400/20 px-3 py-2 text-base text-cyan-200"
                >
                  Create New Post
                </a>
                <a
                  href="#"
                  className="block rounded-md px-3 py-2 text-base text-slate-200 transition hover:bg-white/10"
                >
                  Newsletter Dashboard
                </a>
                <a
                  href="#"
                  className="block rounded-md px-3 py-2 text-base text-slate-200 transition hover:bg-white/10"
                >
                  Posts Dashboard
                </a>
              </nav>

              <Button
                variant="outline"
                className="w-full border-white/30 bg-transparent text-slate-100 hover:bg-white/10 hover:text-slate-100"
              >
                <LogOut className="mr-2 size-4" />
                Sign out
              </Button>
            </CardContent>
          </Card>
        </aside>

        <main>
          <div className="mb-4">
            <h2 className="text-4xl leading-tight font-semibold tracking-tight">New post upload</h2>
            <p className="mt-1 text-sm text-slate-400">
              Requires Clerk role <code className="rounded bg-slate-900 px-1 text-pink-400">admin</code> in public metadata.
            </p>
          </div>

          <Card className="rounded-2xl border-white/10 bg-slate-900/75">
            <CardContent className="space-y-5 p-4 sm:p-6">
              <div className="space-y-2">
                <Label className="text-base font-semibold text-slate-100">
                  Markdown <span className="text-rose-400">*</span>
                </Label>

                <div
                  className={cn(
                    "rounded-xl border-2 border-dashed border-white/20 bg-black/20 p-4 transition",
                    "cursor-pointer",
                    isDragOver && "border-cyan-300 bg-cyan-400/10",
                    markdown.trim() && "border-solid bg-slate-950/50",
                  )}
                  onDragOver={(event) => {
                    event.preventDefault()
                    setIsDragOver(true)
                  }}
                  onDragLeave={(event) => {
                    event.preventDefault()
                    setIsDragOver(false)
                  }}
                  onDrop={onDrop}
                  onClick={() => {
                    if (!markdown.trim()) {
                      hiddenFileInputRef.current?.click()
                    }
                  }}
                >
                  {markdown.trim() ? (
                    <Textarea
                      value={markdown}
                      onChange={(event) => setMarkdown(event.target.value)}
                      spellCheck={false}
                      className="min-h-[320px] resize-y border-white/15 bg-slate-950/80 font-mono leading-relaxed text-slate-100"
                    />
                  ) : (
                    <div className="flex min-h-[150px] flex-col items-center justify-center gap-2 text-center text-slate-400">
                      <p className="text-3xl font-medium text-slate-300">Drag and drop your .md file here</p>
                      <p className="text-lg">Or click to select a file</p>
                      <Button
                        variant="outline"
                        className="border-white/30 bg-transparent text-slate-100 hover:bg-white/10 hover:text-slate-100"
                        onClick={(event) => {
                          event.stopPropagation()
                          hiddenFileInputRef.current?.click()
                        }}
                      >
                        Choose File
                      </Button>
                    </div>
                  )}

                  <input
                    ref={hiddenFileInputRef}
                    type="file"
                    accept=".md"
                    className="hidden"
                    onChange={onFileChange}
                  />
                </div>
              </div>

              <div className="grid gap-4 sm:grid-cols-2">
                <div className="space-y-2">
                  <Label htmlFor="title" className="text-base font-semibold text-slate-100">
                    Title <span className="text-rose-400">*</span>
                  </Label>
                  <Input id="title" value={title} onChange={(event) => setTitle(event.target.value)} />
                </div>

                <div className="space-y-2">
                  <Label htmlFor="slug" className="text-base font-semibold text-slate-100">
                    Slug <span className="text-rose-400">*</span>
                  </Label>
                  <Input
                    id="slug"
                    value={slug}
                    onChange={(event) => {
                      setSlug(event.target.value)
                      setIsSlugEdited(true)
                    }}
                  />
                </div>

                <div className="space-y-2 sm:col-span-2">
                  <Label htmlFor="description" className="text-base font-semibold text-slate-100">
                    Description
                  </Label>
                  <Input
                    id="description"
                    value={description}
                    onChange={(event) => {
                      setDescription(event.target.value)
                      setIsDescriptionEdited(true)
                    }}
                  />
                </div>

                <div className="space-y-2 sm:col-span-2">
                  <Label htmlFor="thumbnail" className="text-base font-semibold text-slate-100">
                    Thumbnail URL
                  </Label>
                  <Input
                    id="thumbnail"
                    value={thumbnailUrl}
                    onChange={(event) => setThumbnailUrl(event.target.value)}
                  />
                </div>

                <div className="space-y-2">
                  <Label htmlFor="publishedAt" className="text-base font-semibold text-slate-100">
                    Published at (ISO) <span className="text-rose-400">*</span>
                  </Label>
                  <Input
                    id="publishedAt"
                    type="date"
                    value={publishedAt}
                    onChange={(event) => setPublishedAt(event.target.value)}
                  />
                </div>

                <div className="flex items-end">
                  <Label htmlFor="published" className="flex cursor-pointer items-center gap-2 text-base text-slate-100">
                    <Checkbox
                      id="published"
                      checked={published}
                      onCheckedChange={(checked) => setPublished(checked === true)}
                    />
                    Published
                  </Label>
                </div>

                <div className="space-y-2">
                  <Label htmlFor="tags" className="text-base font-semibold text-slate-100">
                    Tags (comma-separated) <span className="text-rose-400">*</span>
                  </Label>
                  <Input
                    id="tags"
                    value={tagsText}
                    onChange={(event) => {
                      setTagsText(event.target.value)
                      setIsTagsEdited(true)
                    }}
                  />
                </div>

                <div className="space-y-2">
                  <Label htmlFor="aliases" className="text-base font-semibold text-slate-100">
                    Aliases (comma-separated) <span className="text-rose-400">*</span>
                  </Label>
                  <Input
                    id="aliases"
                    value={aliasesText}
                    onChange={(event) => {
                      setAliasesText(event.target.value)
                      setIsAliasesEdited(true)
                    }}
                  />
                </div>
              </div>

              <Button
                type="button"
                disabled={isSubmitDisabled || isExtracting || isSubmitting}
                onClick={() => void onSubmit()}
                className="bg-cyan-500 text-slate-950 hover:bg-cyan-400"
              >
                Submit Post
              </Button>

              {submitted ? (
                <div className="rounded-lg border border-emerald-400/30 bg-emerald-500/10 px-3 py-2 text-sm text-emerald-200">
                  Post submitted in mock mode. Generated slug: <Badge variant="secondary">{submittedSlug}</Badge>
                </div>
              ) : null}
            </CardContent>
          </Card>
        </main>
      </div>

      <footer className="mt-6 border-t border-white/10 bg-slate-950/70 py-3 text-center text-sm text-slate-300">
        © 2026 ScalePath ·
        <a
          className="ml-1 text-cyan-300 underline-offset-4 hover:underline"
          href="https://scalepath.com"
          target="_blank"
          rel="noreferrer"
        >
          scalepath.com
        </a>
      </footer>

      <PublishPostModal
        isOpen={isExtractionModalOpen}
        steps={extractionSteps}
        isRunning={isExtracting}
        title="Extracting metadata..."
        titleDone="Extraction complete"
        titleError="Extraction failed"
        closeLabel="Close"
        onClose={() => {
          if (isExtracting) {
            return
          }
          setIsExtractionModalOpen(false)
          setExtractionSteps([])
        }}
      />

      <PublishPostModal
        isOpen={isSubmitModalOpen}
        steps={submitSteps}
        isRunning={isSubmitting}
        title="Publishing post..."
        titleDone="Publish complete"
        titleError="Publish failed"
        closeLabel="Close"
        onClose={() => {
          if (isSubmitting) {
            return
          }
          setIsSubmitModalOpen(false)
          setSubmitSteps([])
        }}
      />
    </div>
  )
}
