import { createFileRoute } from '@tanstack/react-router'
import { LogOut, Menu } from 'lucide-react'
import { useMemo, useRef, useState } from 'react'
import type { ChangeEvent, DragEvent } from 'react'

import { PublishPostModal } from '#/components/publish-post-modal'
import type { PublishStep } from '#/components/publish-post-modal'
import { Badge } from '#/components/ui/badge'
import { Button } from '#/components/ui/button'
import { Card, CardContent } from '#/components/ui/card'
import { Checkbox } from '#/components/ui/checkbox'
import { Input } from '#/components/ui/input'
import { Label } from '#/components/ui/label'
import { Textarea } from '#/components/ui/textarea'
import { cn } from '#/lib/utils'
import { extractMeta, submitPostMock } from './api/-post-meta.functions'

export const Route = createFileRoute('/')({
  component: HomePage,
})

function formatTodayYmd() {
  return new Date().toISOString().slice(0, 10)
}

function parseCommaSeparated(text: string): string[] {
  return text
    .split(',')
    .map((value) => value.trim())
    .filter(Boolean)
}

function HomePage() {
  const [isMenuOpen, setIsMenuOpen] = useState(false)

  const [markdown, setMarkdown] = useState('')
  const [title, setTitle] = useState('')
  const [slug, setSlug] = useState('')
  const [description, setDescription] = useState('')
  const [thumbnailUrl, setThumbnailUrl] = useState('')
  const [publishedAt, setPublishedAt] = useState(formatTodayYmd())
  const [published, setPublished] = useState(true)
  const [tagsText, setTagsText] = useState('')
  const [aliasesText, setAliasesText] = useState('')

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
  const [submittedSlug, setSubmittedSlug] = useState('')

  const hiddenFileInputRef = useRef<HTMLInputElement | null>(null)

  const tags = useMemo(() => parseCommaSeparated(tagsText), [tagsText])
  const aliases = useMemo(() => parseCommaSeparated(aliasesText), [aliasesText])

  const isExtracting = useMemo(
    () => extractionSteps.some((step) => step.status === 'running'),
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
      status: 'running',
      message: 'Extracting title...',
    })

    try {
      const extraction = await extractMeta({
        data: {
          markdown: content,
          sourceSlug: slug.trim() || undefined,
        },
      })

      if (extraction.meta.title) {
        setTitle(extraction.meta.title)
        updateLastExtractionStep({
          status: 'success',
          message: 'Title extracted',
          detail: extraction.meta.title,
        })
      } else {
        updateLastExtractionStep({
          status: 'warning',
          message: 'Title was not found in markdown',
        })
      }

      appendExtractionStep({
        status: 'running',
        message: 'Computing slug and aliases...',
      })

      if (!isSlugEdited) {
        setSlug(extraction.meta.slug)
      }

      const extractedAliases = extraction.meta.aliases.join(', ')
      if (!isAliasesEdited) {
        setAliasesText(extractedAliases || extraction.meta.slug)
      }

      updateLastExtractionStep({
        status: 'success',
        message: 'Slug & aliases computed',
        detail: extraction.meta.slug,
      })

      appendExtractionStep({
        status: 'running',
        message: 'Extracting thumbnail URL...',
      })

      if (extraction.meta.thumbnailUrl) {
        setThumbnailUrl(extraction.meta.thumbnailUrl)
        updateLastExtractionStep({
          status: 'success',
          message: 'Thumbnail URL extracted',
        })
      } else {
        updateLastExtractionStep({
          status: 'warning',
          message: 'No image found. Thumbnail is optional.',
        })
      }

      if (extraction.meta.date) {
        setPublishedAt(extraction.meta.date.slice(0, 10))
      }

      if (typeof extraction.meta.published === 'boolean') {
        setPublished(extraction.meta.published)
      }

      appendExtractionStep({ status: 'separator' })

      appendExtractionStep({
        status: 'running',
        message: 'Creating description...',
      })

      if (!isDescriptionEdited) {
        setDescription(extraction.meta.description ?? '')
      }

      if (extraction.meta.description) {
        updateLastExtractionStep({
          status: 'success',
          message: 'Description created',
          detail:
            extraction.meta.description.length > 90
              ? `${extraction.meta.description.slice(0, 90)}...`
              : extraction.meta.description,
        })
      } else {
        updateLastExtractionStep({
          status: extraction.ai.status === 'failed' ? 'error' : 'warning',
          message:
            extraction.ai.status === 'failed'
              ? 'Description generation failed'
              : 'Description is empty',
          detail: extraction.warnings[0],
        })
      }

      appendExtractionStep({
        status: 'running',
        message: 'Creating tags...',
      })

      if (!isTagsEdited) {
        setTagsText(extraction.meta.tags.join(', '))
      }

      if (extraction.meta.tags.length > 0) {
        updateLastExtractionStep({
          status: 'success',
          message: 'Tags created',
          detail: extraction.meta.tags.join(', '),
        })
      } else {
        updateLastExtractionStep({
          status: extraction.ai.status === 'failed' ? 'error' : 'warning',
          message:
            extraction.ai.status === 'failed'
              ? 'Tag generation failed'
              : 'No tags were generated',
          detail: extraction.warnings[0],
        })
      }
    } catch (error) {
      updateLastExtractionStep({
        status: 'error',
        message: 'Metadata extraction failed',
        detail: error instanceof Error ? error.message : 'Unknown error',
      })

      appendExtractionStep({
        status: 'error',
        message: 'Please fill fields manually and continue',
      })
    }
  }

  const processMarkdownFile = (file: File) => {
    if (!file.name.endsWith('.md')) {
      setSubmitSteps([{ status: 'error', message: 'Only .md files are allowed' }])
      setIsSubmitModalOpen(true)
      return
    }

    const reader = new FileReader()
    reader.onload = (event) => {
      const content = event.target?.result
      if (typeof content !== 'string') {
        return
      }

      setMarkdown(content)
      void applyMarkdownExtraction(content)
    }

    reader.onerror = () => {
      setSubmitSteps([{ status: 'error', message: 'Failed to read markdown file' }])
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
    const file = event.dataTransfer.files.item(0)
    if (file === null) {
      return
    }

    processMarkdownFile(file)
  }

  const onSubmit = async () => {
    setIsSubmitting(true)
    setSubmitted(false)
    setSubmitSteps([])
    setIsSubmitModalOpen(true)

    appendSubmitStep({ status: 'running', message: 'Saving metadata...' })

    try {
      const result = await submitPostMock({
        data: {
          title: title.trim(),
          slug: slug.trim(),
          description: description.trim() || null,
          thumbnailUrl: thumbnailUrl.trim() || null,
          publishedAt,
          published,
          tags,
          aliases,
          markdown,
        },
      })

      updateLastSubmitStep({ status: 'success', message: 'Metadata saved' })
      appendSubmitStep({ status: 'running', message: 'Uploading markdown...' })
      updateLastSubmitStep({ status: 'success', message: 'Markdown uploaded' })

      setSubmittedSlug(result.slug)
      setSubmitted(true)
    } catch (error) {
      updateLastSubmitStep({
        status: 'error',
        message: 'Submit failed',
        detail: error instanceof Error ? error.message : 'Unknown error',
      })
    } finally {
      setIsSubmitting(false)
    }
  }

  return (
    <div className="app-bg text-slate-100">
      <header className="top-shell sticky top-0 z-20 mb-3 rounded-none border-0">
        <div className="mx-auto flex w-full max-w-7xl items-center gap-2 px-4 py-2 sm:px-6">
          <Button
            type="button"
            variant="outline"
            size="sm"
            className="border-white/35 bg-transparent text-slate-100 hover:bg-white/10 hover:text-slate-100"
            aria-label="Open menu"
            onClick={() => setIsMenuOpen((prev) => !prev)}
          >
            <Menu className="size-4" />
          </Button>
          <h1 className="text-xl font-semibold">My Blog</h1>
          <Button
            type="button"
            variant="outline"
            size="sm"
            className="ml-auto border-white/35 bg-transparent text-slate-100 hover:bg-white/10 hover:text-slate-100"
          >
            Intro video
          </Button>
        </div>
      </header>

      <div className="mx-auto w-full max-w-7xl px-4 pb-4 sm:px-6">
        <div className="grid gap-3 lg:grid-cols-[280px_1fr]">
          <aside className={cn('lg:block', isMenuOpen ? 'block' : 'hidden lg:block')}>
            <Card className="sidebar-shell rounded-4xl border-white/12">
              <CardContent className="p-3">
                <h2 className="mb-3 text-xs font-semibold tracking-[0.12em] text-slate-400 uppercase">
                  Navigation
                </h2>
                <nav className="flex flex-col gap-1">
                  <a className="nav-link rounded-md px-3 py-2 text-slate-200" href="#">
                    Home
                  </a>
                  <a className="nav-link rounded-md px-3 py-2 text-slate-200" href="#">
                    About
                  </a>
                  <a className="nav-link rounded-md px-3 py-2 text-slate-200" href="#">
                    Services
                  </a>
                  <a className="nav-link rounded-md px-3 py-2 text-slate-200" href="#">
                    Blog
                  </a>
                  <a className="nav-link rounded-md px-3 py-2 text-slate-200" href="#">
                    Contact
                  </a>
                  <hr className="my-2 border-white/15" />
                  <a className="nav-link rounded-md px-3 py-2 text-slate-200" href="#">
                    Settings
                  </a>
                  <a className="nav-link active rounded-md px-3 py-2 text-cyan-200" href="#">
                    Create New Post
                  </a>
                  <a className="nav-link rounded-md px-3 py-2 text-slate-200" href="#">
                    Newsletter Dashboard
                  </a>
                  <a className="nav-link rounded-md px-3 py-2 text-slate-200" href="#">
                    Posts Dashboard
                  </a>
                </nav>
                <Button
                  type="button"
                  variant="outline"
                  size="sm"
                  className="mt-3 w-full border-white/35 bg-transparent text-slate-100 hover:bg-white/10 hover:text-slate-100"
                >
                  <LogOut className="size-4" />
                  Sign out
                </Button>
              </CardContent>
            </Card>
          </aside>

          <main>
            <div className="mb-3">
              <h2 className="mb-1 text-4xl leading-tight font-semibold">New post upload</h2>
              <p className="mb-0 text-sm text-slate-400">
                Requires Clerk role{' '}
                <code className="rounded bg-slate-900 px-1 text-pink-400">admin</code> in public metadata.
              </p>
            </div>

            <Card className="main-card rounded-3xl border-white/12">
              <CardContent className="p-4 sm:p-6">
                <div className="mb-4">
                  <Label className="mb-2 block text-base font-semibold text-slate-100">
                    Markdown <span className="text-rose-400">*</span>
                  </Label>

                  <div
                    className={cn('dropzone p-3', {
                      'drag-over': isDragOver,
                      'has-content': !!markdown.trim(),
                    })}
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
                        className="markdown-area"
                      />
                    ) : (
                      <div className="empty-state flex h-full flex-col items-center justify-center gap-2 text-center text-slate-400">
                        <p className="mb-0 text-2xl text-slate-300">Drag and drop your .md file here</p>
                        <p className="mb-0 text-base">Or click to select a file</p>
                        <Button
                          type="button"
                          variant="outline"
                          className="border-white/35 bg-transparent text-slate-100 hover:bg-white/10 hover:text-slate-100"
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

                <div className="grid gap-3 md:grid-cols-2">
                  <div>
                    <Label className="mb-2 block text-base font-semibold text-slate-100">
                      Title <span className="text-rose-400">*</span>
                    </Label>
                    <Input value={title} onChange={(event) => setTitle(event.target.value)} />
                  </div>

                  <div>
                    <Label className="mb-2 block text-base font-semibold text-slate-100">
                      Slug <span className="text-rose-400">*</span>
                    </Label>
                    <Input
                      value={slug}
                      onChange={(event) => {
                        setSlug(event.target.value)
                        setIsSlugEdited(true)
                      }}
                    />
                  </div>

                  <div className="md:col-span-2">
                    <Label className="mb-2 block text-base font-semibold text-slate-100">Description</Label>
                    <Input
                      value={description}
                      onChange={(event) => {
                        setDescription(event.target.value)
                        setIsDescriptionEdited(true)
                      }}
                    />
                  </div>

                  <div className="md:col-span-2">
                    <Label className="mb-2 block text-base font-semibold text-slate-100">Thumbnail URL</Label>
                    <Input value={thumbnailUrl} onChange={(event) => setThumbnailUrl(event.target.value)} />
                  </div>

                  <div>
                    <Label className="mb-2 block text-base font-semibold text-slate-100">
                      Published at (ISO) <span className="text-rose-400">*</span>
                    </Label>
                    <Input
                      type="date"
                      value={publishedAt}
                      onChange={(event) => setPublishedAt(event.target.value)}
                    />
                  </div>

                  <div className="flex items-end pb-1">
                    <Label className="flex cursor-pointer items-center gap-2 text-base text-slate-100">
                      <Checkbox
                        checked={published}
                        onCheckedChange={(checked) => setPublished(checked === true)}
                      />
                      Published
                    </Label>
                  </div>

                  <div>
                    <Label className="mb-2 block text-base font-semibold text-slate-100">
                      Tags (comma-separated) <span className="text-rose-400">*</span>
                    </Label>
                    <Input
                      value={tagsText}
                      onChange={(event) => {
                        setTagsText(event.target.value)
                        setIsTagsEdited(true)
                      }}
                    />
                  </div>

                  <div>
                    <Label className="mb-2 block text-base font-semibold text-slate-100">
                      Aliases (comma-separated) <span className="text-rose-400">*</span>
                    </Label>
                    <Input
                      value={aliasesText}
                      onChange={(event) => {
                        setAliasesText(event.target.value)
                        setIsAliasesEdited(true)
                      }}
                    />
                  </div>
                </div>

                <div className="mt-4">
                  <Button
                    type="button"
                    className="bg-cyan-500 text-slate-950 hover:bg-cyan-400"
                    disabled={isSubmitDisabled || isExtracting || isSubmitting}
                    onClick={() => void onSubmit()}
                  >
                    Submit Post
                  </Button>
                </div>

                {submitted ? (
                  <div className="mt-3 rounded-lg border border-emerald-500/30 bg-emerald-500/10 p-2 text-sm text-emerald-200">
                    Post submitted in mock mode. Generated slug:{' '}
                    <Badge variant="secondary">{submittedSlug}</Badge>
                  </div>
                ) : null}
              </CardContent>
            </Card>
          </main>
        </div>
      </div>

      <footer className="footer-shell mt-3 py-3 text-center text-sm text-slate-300">
        © 2026 ScalePath ·{' '}
        <a href="https://scalepath.com" target="_blank" rel="noreferrer">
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
