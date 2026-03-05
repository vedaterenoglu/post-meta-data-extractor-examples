import { createFileRoute } from '@tanstack/solid-router'
import { Show, createMemo, createSignal } from 'solid-js'
import PublishPostModal from '../components/publish-post-modal'
import type { PublishStep } from '../components/publish-post-modal'
import { extractMeta, submitPostMock } from './api/-post-meta.functions'

export const Route = createFileRoute('/')({
  component: HomePage,
})

function formatTodayYmd(): string {
  return new Date().toISOString().slice(0, 10)
}

function parseCommaSeparated(text: string): string[] {
  return text
    .split(',')
    .map((value) => value.trim())
    .filter(Boolean)
}

function HomePage() {
  const [isMenuOpen, setIsMenuOpen] = createSignal(false)

  const [markdown, setMarkdown] = createSignal('')
  const [title, setTitle] = createSignal('')
  const [slug, setSlug] = createSignal('')
  const [description, setDescription] = createSignal('')
  const [thumbnailUrl, setThumbnailUrl] = createSignal('')
  const [publishedAt, setPublishedAt] = createSignal(formatTodayYmd())
  const [published, setPublished] = createSignal(true)
  const [tagsText, setTagsText] = createSignal('')
  const [aliasesText, setAliasesText] = createSignal('')

  const [isSlugEdited, setIsSlugEdited] = createSignal(false)
  const [isAliasesEdited, setIsAliasesEdited] = createSignal(false)
  const [isDescriptionEdited, setIsDescriptionEdited] = createSignal(false)
  const [isTagsEdited, setIsTagsEdited] = createSignal(false)

  const [isDragOver, setIsDragOver] = createSignal(false)

  const [isExtractionModalOpen, setIsExtractionModalOpen] = createSignal(false)
  const [extractionSteps, setExtractionSteps] = createSignal<PublishStep[]>([])
  const isExtracting = createMemo(() =>
    extractionSteps().some((step) => step.status === 'running'),
  )

  const [isSubmitModalOpen, setIsSubmitModalOpen] = createSignal(false)
  const [submitSteps, setSubmitSteps] = createSignal<PublishStep[]>([])
  const [isSubmitting, setIsSubmitting] = createSignal(false)
  const [submitted, setSubmitted] = createSignal(false)
  const [submittedSlug, setSubmittedSlug] = createSignal('')

  let hiddenFileInput: HTMLInputElement | undefined

  const tags = createMemo(() => parseCommaSeparated(tagsText()))
  const aliases = createMemo(() => parseCommaSeparated(aliasesText()))

  const isSubmitDisabled = createMemo(
    () =>
      !markdown().trim() ||
      !title().trim() ||
      !slug().trim() ||
      !publishedAt().trim() ||
      tags().length === 0 ||
      aliases().length === 0,
  )

  function appendExtractionStep(step: PublishStep) {
    setExtractionSteps((prev) => [...prev, step])
  }

  function updateLastExtractionStep(step: PublishStep) {
    setExtractionSteps((prev) =>
      prev.map((item, index) => (index === prev.length - 1 ? step : item)),
    )
  }

  function appendSubmitStep(step: PublishStep) {
    setSubmitSteps((prev) => [...prev, step])
  }

  function updateLastSubmitStep(step: PublishStep) {
    setSubmitSteps((prev) =>
      prev.map((item, index) => (index === prev.length - 1 ? step : item)),
    )
  }

  async function applyMarkdownExtraction(content: string) {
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
          sourceSlug: slug().trim() || undefined,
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
      if (!isSlugEdited()) {
        setSlug(extraction.meta.slug)
      }
      const extractedAliases = extraction.meta.aliases.join(', ')
      if (!isAliasesEdited()) {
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

      if (!isDescriptionEdited()) {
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
          status:
            extraction.ai.status === 'failed' ? 'error' : 'warning',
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

      if (!isTagsEdited()) {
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
          status:
            extraction.ai.status === 'failed' ? 'error' : 'warning',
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

  function processMarkdownFile(file: File) {
    if (!file.name.endsWith('.md')) {
      setSubmitSteps([
        {
          status: 'error',
          message: 'Only .md files are allowed',
        },
      ])
      setIsSubmitModalOpen(true)
      return
    }

    const reader = new FileReader()
    reader.onload = (event) => {
      const content = event.target?.result
      if (typeof content !== 'string') return
      setMarkdown(content)
      void applyMarkdownExtraction(content)
    }
    reader.onerror = () => {
      setSubmitSteps([
        {
          status: 'error',
          message: 'Failed to read markdown file',
        },
      ])
      setIsSubmitModalOpen(true)
    }
    reader.readAsText(file)
  }

  function onDrop(event: DragEvent) {
    event.preventDefault()
    setIsDragOver(false)
    const files = event.dataTransfer?.files
    if (!files || files.length === 0) return
    processMarkdownFile(files[0])
  }

  async function onSubmit() {
    setIsSubmitting(true)
    setSubmitted(false)
    setSubmitSteps([])
    setIsSubmitModalOpen(true)

    appendSubmitStep({
      status: 'running',
      message: 'Saving metadata...',
    })

    try {
      const response = await submitPostMock({
        data: {
          title: title().trim(),
          slug: slug().trim(),
          description: description().trim() || null,
          thumbnailUrl: thumbnailUrl().trim() || null,
          publishedAt: publishedAt(),
          published: published(),
          tags: tags(),
          aliases: aliases(),
          markdown: markdown(),
        },
      })

      updateLastSubmitStep({
        status: 'success',
        message: 'Metadata saved',
      })

      appendSubmitStep({
        status: 'running',
        message: 'Uploading markdown...',
      })

      updateLastSubmitStep({
        status: 'success',
        message: 'Markdown uploaded',
      })

      setSubmittedSlug(response.slug)
      setSubmitted(true)
      setIsSubmitting(false)
    } catch (error) {
      updateLastSubmitStep({
        status: 'error',
        message: 'Submit failed',
        detail: error instanceof Error ? error.message : 'Unknown error',
      })
      setIsSubmitting(false)
    }
  }

  return (
    <div class="app-shell">
      <header class="site-header">
        <div class="page-wrap nav-shell">
          <button
            type="button"
            onClick={() => setIsMenuOpen((prev) => !prev)}
            class="btn-soft menu-toggle"
            aria-label="Open menu"
          >
            ☰
          </button>
          <a class="brand-pill" href="#">
            <span class="brand-dot" />
            <span class="display-title brand-title">My Blog Studio</span>
          </a>
          <button
            type="button"
            class="btn-soft ml-auto"
          >
            Intro video
          </button>
        </div>
      </header>

      <div class="page-wrap app-grid">
        <aside
          classList={{
            'island-shell side-panel': true,
            hidden: !isMenuOpen(),
            'lg:block': true,
          }}
        >
          <h2 class="island-kicker mb-3">
            Navigation
          </h2>
          <nav class="side-nav">
            <a class="side-link is-active" href="#">
              Home
            </a>
            <a class="side-link" href="#">
              About
            </a>
            <a class="side-link" href="#">
              Services
            </a>
            <a class="side-link" href="#">
              Blog
            </a>
            <a class="side-link" href="#">
              Contact
            </a>
            <hr class="section-separator" />
            <a class="side-link" href="#">
              Settings
            </a>
            <a class="side-link side-link-accent" href="#">
              Create New Post
            </a>
            <a class="side-link" href="#">
              Newsletter Dashboard
            </a>
            <a class="side-link" href="#">
              Posts Dashboard
            </a>
          </nav>
          <button
            type="button"
            class="btn-soft mt-4 w-full"
          >
            Sign out
          </button>
        </aside>

        <main class="main-panel rise-in">
          <div class="hero-head">
            <p class="island-kicker">Publishing desk</p>
            <h2 class="display-title hero-title">New post upload</h2>
            <p class="hero-copy">
              Requires Clerk role <code>admin</code> in public metadata.
            </p>
          </div>

          <section class="island-shell editor-panel">
            <div class="field-stack">
              <label class="field-label">
                Markdown <span class="required">*</span>
              </label>

              <div
                classList={{
                  dropzone: true,
                  'dropzone-active': isDragOver(),
                }}
                onDragOver={(event) => {
                  event.preventDefault()
                  setIsDragOver(true)
                }}
                onDragLeave={(event) => {
                  event.preventDefault()
                  setIsDragOver(false)
                }}
                onDrop={onDrop}
              >
                <Show
                  when={markdown().trim().length > 0}
                  fallback={
                    <div class="dropzone-placeholder">
                      <p>Drag and drop your .md file here</p>
                      <p class="dropzone-note">Or click to select a file</p>
                      <button
                        type="button"
                        class="btn-soft"
                        onClick={() => hiddenFileInput?.click()}
                      >
                        Choose File
                      </button>
                    </div>
                  }
                >
                  <textarea
                    value={markdown()}
                    onInput={(event) => setMarkdown(event.currentTarget.value)}
                    class="editor-textarea"
                  />
                </Show>

                <input
                  ref={hiddenFileInput}
                  type="file"
                  accept=".md"
                  class="hidden"
                  onChange={(event) => {
                    const file = event.currentTarget.files?.[0]
                    if (!file) return
                    processMarkdownFile(file)
                  }}
                />
              </div>
            </div>

            <div class="form-grid">
              <label class="field">
                <span>
                  Title <span class="required">*</span>
                </span>
                <input
                  value={title()}
                  onInput={(event) => setTitle(event.currentTarget.value)}
                  class="field-input"
                />
              </label>

              <label class="field">
                <span>
                  Slug <span class="required">*</span>
                </span>
                <input
                  value={slug()}
                  onInput={(event) => {
                    setSlug(event.currentTarget.value)
                    setIsSlugEdited(true)
                  }}
                  class="field-input"
                />
              </label>

              <label class="field md:col-span-2">
                <span>Description</span>
                <input
                  value={description()}
                  onInput={(event) => {
                    setDescription(event.currentTarget.value)
                    setIsDescriptionEdited(true)
                  }}
                  class="field-input"
                />
              </label>

              <label class="field md:col-span-2">
                <span>Thumbnail URL</span>
                <input
                  value={thumbnailUrl()}
                  onInput={(event) => setThumbnailUrl(event.currentTarget.value)}
                  class="field-input"
                />
              </label>

              <label class="field">
                <span>
                  Published at (ISO) <span class="required">*</span>
                </span>
                <input
                  type="date"
                  value={publishedAt()}
                  onInput={(event) => setPublishedAt(event.currentTarget.value)}
                  class="field-input"
                />
              </label>

              <label class="field-checkbox-wrap">
                <input
                  type="checkbox"
                  checked={published()}
                  onInput={(event) => setPublished(event.currentTarget.checked)}
                  class="field-checkbox"
                />
                Published
              </label>

              <label class="field">
                <span>
                  Tags (comma-separated) <span class="required">*</span>
                </span>
                <input
                  value={tagsText()}
                  onInput={(event) => {
                    setTagsText(event.currentTarget.value)
                    setIsTagsEdited(true)
                  }}
                  class="field-input"
                />
              </label>

              <label class="field">
                <span>
                  Aliases (comma-separated) <span class="required">*</span>
                </span>
                <input
                  value={aliasesText()}
                  onInput={(event) => {
                    setAliasesText(event.currentTarget.value)
                    setIsAliasesEdited(true)
                  }}
                  class="field-input"
                />
              </label>
            </div>

            <div class="editor-actions">
              <button
                type="button"
                onClick={onSubmit}
                disabled={
                  isSubmitDisabled() || isExtracting() || isSubmitting()
                }
                class="btn-primary"
              >
                Submit Post
              </button>
            </div>
          </section>

          <Show when={submitted()}>
            <section class="notice-success">
              Post submitted in mock mode. Generated slug:{' '}
              <code>{submittedSlug()}</code>
            </section>
          </Show>
        </main>
      </div>

      <footer class="site-footer">
        © 2026 ScalePath ·{' '}
        <a
          class="footer-link"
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
        onClose={() => {
          if (isExtracting()) return
          setIsExtractionModalOpen(false)
          setExtractionSteps([])
        }}
        title="Extracting metadata..."
        titleDone="Extraction complete"
        titleError="Extraction failed"
        closeLabel="Close"
      />

      <PublishPostModal
        isOpen={isSubmitModalOpen}
        steps={submitSteps}
        isRunning={isSubmitting}
        onClose={() => {
          if (isSubmitting()) return
          setIsSubmitModalOpen(false)
          setSubmitSteps([])
        }}
        title="Publishing post..."
        titleDone="Publish complete"
        titleError="Publish failed"
        closeLabel="Close"
      />
    </div>
  )
}
