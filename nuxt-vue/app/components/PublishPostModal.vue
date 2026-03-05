<script setup lang="ts">
export type PublishStep =
  | {
      status: 'running' | 'success' | 'warning' | 'error'
      message: string
      detail?: string
    }
  | {
      status: 'separator'
      message?: never
      detail?: never
    }

const props = defineProps<{
  isOpen: boolean
  steps: PublishStep[]
  isRunning: boolean
  title: string
  titleDone: string
  titleError: string
  closeLabel: string
}>()

const emit = defineEmits<{
  close: []
}>()

const hasError = computed(() =>
  props.steps.some((step) => step.status === 'error'),
)

const modalTitle = computed(() => {
  if (hasError.value) return props.titleError
  if (!props.isRunning && props.steps.length > 0) return props.titleDone
  return props.title
})
</script>

<template>
  <div v-if="isOpen" class="modal d-block" tabindex="-1" aria-modal="true" role="dialog">
    <div class="modal-dialog modal-dialog-centered modal-lg">
      <div class="modal-content bg-dark text-light border-secondary">
        <div class="modal-header border-secondary px-4 py-3">
          <h5 class="modal-title fw-semibold mb-0 pe-2">{{ modalTitle }}</h5>
          <button
            type="button"
            class="btn btn-outline-light btn-sm px-3 flex-shrink-0 ms-auto"
            :disabled="isRunning"
            @click="emit('close')"
          >
            {{ closeLabel }}
          </button>
        </div>

        <div class="modal-body">
          <ul class="list-group list-group-flush rounded border border-secondary overflow-hidden">
            <template v-for="(step, index) in steps" :key="index">
              <li
                v-if="step.status !== 'separator'"
                class="list-group-item bg-transparent text-light border-secondary"
              >
                <div class="d-flex align-items-start gap-2">
                  <span
                    class="badge rounded-pill mt-1"
                    :class="{
                      'text-bg-secondary': step.status === 'running',
                      'text-bg-success': step.status === 'success',
                      'text-bg-warning text-dark': step.status === 'warning',
                      'text-bg-danger': step.status === 'error',
                    }"
                  >
                    {{
                      step.status === 'running'
                        ? '...'
                        : step.status === 'success'
                          ? '✓'
                          : step.status === 'warning'
                            ? '⚠'
                            : '×'
                    }}
                  </span>
                  <div class="small">
                    <div>{{ step.message }}</div>
                    <div v-if="step.detail" class="text-secondary mt-1">
                      {{ step.detail }}
                    </div>
                  </div>
                </div>
              </li>
              <li
                v-else
                class="list-group-item bg-transparent border-secondary py-1"
              >
                <hr class="my-1 border-secondary">
              </li>
            </template>
          </ul>
        </div>
      </div>
    </div>
  </div>
  <div v-if="isOpen" class="modal-backdrop fade show" />
</template>

<style scoped>
.modal-title {
  font-size: 1.55rem;
  line-height: 1.2;
}

@media (max-width: 576px) {
  .modal-header {
    align-items: stretch;
    flex-direction: column;
    gap: 0.625rem;
  }

  .modal-header .btn {
    margin-left: 0 !important;
    width: 100%;
  }
}
</style>
