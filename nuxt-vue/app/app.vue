<script setup lang="ts">
import type { PublishStep } from './components/PublishPostModal.vue'
import PublishPostModal from './components/PublishPostModal.vue'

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
    status: 'success' | 'failed'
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

useSeoMeta({
  title: 'My Blog',
})

const isMenuOpen = ref(false)

const markdown = ref('')
const title = ref('')
const slug = ref('')
const description = ref('')
const thumbnailUrl = ref('')
const publishedAt = ref(formatTodayYmd())
const published = ref(true)
const tagsText = ref('')
const aliasesText = ref('')

const isSlugEdited = ref(false)
const isAliasesEdited = ref(false)
const isDescriptionEdited = ref(false)
const isTagsEdited = ref(false)

const isDragOver = ref(false)

const isExtractionModalOpen = ref(false)
const extractionSteps = ref<PublishStep[]>([])
const isExtracting = computed(() =>
  extractionSteps.value.some((step) => step.status === 'running'),
)

const isSubmitModalOpen = ref(false)
const submitSteps = ref<PublishStep[]>([])
const isSubmitting = ref(false)
const submitted = ref(false)
const submittedSlug = ref('')

const hiddenFileInput = ref<HTMLInputElement | null>(null)

const tags = computed(() => parseCommaSeparated(tagsText.value))
const aliases = computed(() => parseCommaSeparated(aliasesText.value))

const isSubmitDisabled = computed(
  () =>
    !markdown.value.trim() ||
    !title.value.trim() ||
    !slug.value.trim() ||
    !publishedAt.value.trim() ||
    tags.value.length === 0 ||
    aliases.value.length === 0,
)

function formatTodayYmd(): string {
  return new Date().toISOString().slice(0, 10)
}

function parseCommaSeparated(text: string): string[] {
  return text
    .split(',')
    .map((value) => value.trim())
    .filter(Boolean)
}

function appendExtractionStep(step: PublishStep): void {
  extractionSteps.value = [...extractionSteps.value, step]
}

function updateLastExtractionStep(step: PublishStep): void {
  extractionSteps.value = extractionSteps.value.map((item, index) =>
    index === extractionSteps.value.length - 1 ? step : item,
  )
}

function appendSubmitStep(step: PublishStep): void {
  submitSteps.value = [...submitSteps.value, step]
}

function updateLastSubmitStep(step: PublishStep): void {
  submitSteps.value = submitSteps.value.map((item, index) =>
    index === submitSteps.value.length - 1 ? step : item,
  )
}

async function applyMarkdownExtraction(content: string): Promise<void> {
  extractionSteps.value = []
  isExtractionModalOpen.value = true

  appendExtractionStep({
    status: 'running',
    message: 'Extracting title...',
  })

  try {
    const extraction = await $fetch<ExtractMetaResponse>('/api/extract-meta', {
      method: 'POST',
      body: {
        markdown: content,
        sourceSlug: slug.value.trim() || undefined,
      },
    })

    if (extraction.meta.title) {
      title.value = extraction.meta.title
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

    if (!isSlugEdited.value) {
      slug.value = extraction.meta.slug
    }

    const extractedAliases = extraction.meta.aliases.join(', ')
    if (!isAliasesEdited.value) {
      aliasesText.value = extractedAliases || extraction.meta.slug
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
      thumbnailUrl.value = extraction.meta.thumbnailUrl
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
      publishedAt.value = extraction.meta.date.slice(0, 10)
    }
    if (typeof extraction.meta.published === 'boolean') {
      published.value = extraction.meta.published
    }

    appendExtractionStep({ status: 'separator' })

    appendExtractionStep({
      status: 'running',
      message: 'Creating description...',
    })

    if (!isDescriptionEdited.value) {
      description.value = extraction.meta.description ?? ''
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

    if (!isTagsEdited.value) {
      tagsText.value = extraction.meta.tags.join(', ')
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

function processMarkdownFile(file: File): void {
  if (!file.name.endsWith('.md')) {
    submitSteps.value = [
      {
        status: 'error',
        message: 'Only .md files are allowed',
      },
    ]
    isSubmitModalOpen.value = true
    return
  }

  const reader = new FileReader()
  reader.onload = (event) => {
    const content = event.target?.result
    if (typeof content !== 'string') return
    markdown.value = content
    void applyMarkdownExtraction(content)
  }
  reader.onerror = () => {
    submitSteps.value = [
      {
        status: 'error',
        message: 'Failed to read markdown file',
      },
    ]
    isSubmitModalOpen.value = true
  }
  reader.readAsText(file)
}

function onFileChange(event: Event): void {
  const target = event.target as HTMLInputElement
  const file = target.files?.[0]
  if (!file) return
  processMarkdownFile(file)
}

function onDrop(event: DragEvent): void {
  event.preventDefault()
  isDragOver.value = false
  const files = event.dataTransfer?.files
  if (!files || files.length === 0) return
  processMarkdownFile(files[0]!)
}

async function onSubmit(): Promise<void> {
  isSubmitting.value = true
  submitted.value = false
  submitSteps.value = []
  isSubmitModalOpen.value = true

  appendSubmitStep({
    status: 'running',
    message: 'Saving metadata...',
  })

  try {
    const response = await $fetch<SubmitPostResponse>('/api/submit-post', {
      method: 'POST',
      body: {
        title: title.value.trim(),
        slug: slug.value.trim(),
        description: description.value.trim() || null,
        thumbnailUrl: thumbnailUrl.value.trim() || null,
        publishedAt: publishedAt.value,
        published: published.value,
        tags: tags.value,
        aliases: aliases.value,
        markdown: markdown.value,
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

    submittedSlug.value = response.slug
    submitted.value = true
    isSubmitting.value = false
  } catch (error) {
    updateLastSubmitStep({
      status: 'error',
      message: 'Submit failed',
      detail: error instanceof Error ? error.message : 'Unknown error',
    })
    isSubmitting.value = false
  }
}

function closeExtractionModal(): void {
  if (isExtracting.value) return
  isExtractionModalOpen.value = false
  extractionSteps.value = []
}

function closeSubmitModal(): void {
  if (isSubmitting.value) return
  isSubmitModalOpen.value = false
  submitSteps.value = []
}
</script>

<template>
  <div class="container-fluid px-0">
    <header class="top-shell sticky-top rounded-0 border-0 mb-3">
      <div class="container py-2 d-flex align-items-center gap-2">
        <button
          type="button"
          class="btn btn-outline-light btn-sm"
          aria-label="Open menu"
          @click="isMenuOpen = !isMenuOpen"
        >
          ☰
        </button>
        <h1 class="h5 mb-0">My Blog</h1>
        <button type="button" class="btn btn-outline-light btn-sm ms-auto">
          Intro video
        </button>
      </div>
    </header>

    <div class="container pb-4">
      <div class="row g-3">
        <aside
          class="col-12 col-lg-3"
          :class="{ 'd-none d-lg-block': !isMenuOpen }"
        >
          <div class="sidebar-shell rounded-4 p-3">
            <h2 class="h6 text-uppercase small text-secondary-emphasis mb-3">
              Navigation
            </h2>
            <nav class="nav flex-column gap-1">
              <a class="nav-link" href="#">Home</a>
              <a class="nav-link" href="#">About</a>
              <a class="nav-link" href="#">Services</a>
              <a class="nav-link" href="#">Blog</a>
              <a class="nav-link" href="#">Contact</a>
              <hr class="border-secondary my-2">
              <a class="nav-link" href="#">Settings</a>
              <a class="nav-link active" href="#">Create New Post</a>
              <a class="nav-link" href="#">Newsletter Dashboard</a>
              <a class="nav-link" href="#">Posts Dashboard</a>
            </nav>
            <button type="button" class="btn btn-outline-light btn-sm w-100 mt-3">
              Sign out
            </button>
          </div>
        </aside>

        <main class="col-12 col-lg-9">
          <div class="mb-3">
            <h2 class="h3 mb-1">New post upload</h2>
            <p class="mb-0 text-secondary small">
              Requires Clerk role <code>admin</code> in public metadata.
            </p>
          </div>

          <section class="main-card rounded-4 p-3 p-md-4">
            <div class="mb-3">
              <label class="form-label fw-semibold"
                >Markdown <span class="text-danger">*</span></label
              >
              <div
                class="dropzone p-3"
                :class="{ 'drag-over': isDragOver, 'has-content': !!markdown.trim() }"
                @dragover.prevent="isDragOver = true"
                @dragleave.prevent="isDragOver = false"
                @drop="onDrop"
                @click="!markdown.trim() && hiddenFileInput?.click()"
              >
                <template v-if="markdown.trim()">
                  <textarea
                    v-model="markdown"
                    class="form-control markdown-area"
                    spellcheck="false"
                  ></textarea>
                </template>
                <template v-else>
                  <div class="empty-state h-100 d-flex flex-column justify-content-center align-items-center text-center text-secondary gap-2">
                    <p class="mb-0">Drag and drop your .md file here</p>
                    <p class="mb-0 small">Or click to select a file</p>
                    <button
                      type="button"
                      class="btn btn-outline-light btn-sm"
                      @click="hiddenFileInput?.click()"
                    >
                      Choose File
                    </button>
                  </div>
                </template>

                <input
                  ref="hiddenFileInput"
                  type="file"
                  accept=".md"
                  class="d-none"
                  @change="onFileChange"
                >
              </div>
            </div>

            <div class="row g-3">
              <div class="col-12 col-md-6">
                <label class="form-label fw-semibold"
                  >Title <span class="text-danger">*</span></label
                >
                <input v-model="title" class="form-control">
              </div>

              <div class="col-12 col-md-6">
                <label class="form-label fw-semibold"
                  >Slug <span class="text-danger">*</span></label
                >
                <input
                  v-model="slug"
                  class="form-control"
                  @input="isSlugEdited = true"
                >
              </div>

              <div class="col-12">
                <label class="form-label fw-semibold">Description</label>
                <input
                  v-model="description"
                  class="form-control"
                  @input="isDescriptionEdited = true"
                >
              </div>

              <div class="col-12">
                <label class="form-label fw-semibold">Thumbnail URL</label>
                <input v-model="thumbnailUrl" class="form-control">
              </div>

              <div class="col-12 col-md-6">
                <label class="form-label fw-semibold"
                  >Published at (ISO) <span class="text-danger">*</span></label
                >
                <input v-model="publishedAt" type="date" class="form-control">
              </div>

              <div class="col-12 col-md-6 d-flex align-items-end">
                <div class="form-check mb-2">
                  <input
                    id="publishedCheck"
                    v-model="published"
                    class="form-check-input"
                    type="checkbox"
                  >
                  <label class="form-check-label" for="publishedCheck">Published</label>
                </div>
              </div>

              <div class="col-12 col-md-6">
                <label class="form-label fw-semibold"
                  >Tags (comma-separated) <span class="text-danger">*</span></label
                >
                <input
                  v-model="tagsText"
                  class="form-control"
                  @input="isTagsEdited = true"
                >
              </div>

              <div class="col-12 col-md-6">
                <label class="form-label fw-semibold"
                  >Aliases (comma-separated) <span class="text-danger">*</span></label
                >
                <input
                  v-model="aliasesText"
                  class="form-control"
                  @input="isAliasesEdited = true"
                >
              </div>
            </div>

            <div class="mt-3">
              <button
                type="button"
                class="btn btn-info text-dark fw-semibold"
                :disabled="isSubmitDisabled || isExtracting || isSubmitting"
                @click="onSubmit"
              >
                Submit Post
              </button>
            </div>
          </section>

          <div v-if="submitted" class="alert alert-success mt-3 mb-0">
            Post submitted in mock mode. Generated slug:
            <code>{{ submittedSlug }}</code>
          </div>
        </main>
      </div>
    </div>

    <footer class="footer-shell small text-center py-3 mt-3">
      © 2026 ScalePath ·
      <a href="https://scalepath.com" target="_blank" rel="noreferrer">
        scalepath.com
      </a>
    </footer>

    <PublishPostModal
      :is-open="isExtractionModalOpen"
      :steps="extractionSteps"
      :is-running="isExtracting"
      title="Extracting metadata..."
      title-done="Extraction complete"
      title-error="Extraction failed"
      close-label="Close"
      @close="closeExtractionModal"
    />

    <PublishPostModal
      :is-open="isSubmitModalOpen"
      :steps="submitSteps"
      :is-running="isSubmitting"
      title="Publishing post..."
      title-done="Publish complete"
      title-error="Publish failed"
      close-label="Close"
      @close="closeSubmitModal"
    />
  </div>
</template>
