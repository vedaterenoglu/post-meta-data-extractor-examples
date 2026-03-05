import { For, Show, createMemo } from 'solid-js'
import type { Accessor } from 'solid-js'
import { Portal } from 'solid-js/web'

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

type PublishPostModalProps = {
  isOpen: Accessor<boolean>
  steps: Accessor<PublishStep[]>
  isRunning: Accessor<boolean>
  onClose: () => void
  title: string
  titleDone: string
  titleError: string
  closeLabel: string
}

export default function PublishPostModal(props: PublishPostModalProps) {
  const hasError = createMemo(() =>
    props.steps().some((step) => step.status === 'error'),
  )

  const modalTitle = createMemo(() => {
    if (hasError()) return props.titleError
    if (!props.isRunning() && props.steps().length > 0) return props.titleDone
    return props.title
  })

  return (
    <Show when={props.isOpen()}>
      <Portal>
        <div class="modal-backdrop">
          <div
            role="dialog"
            aria-modal="true"
            aria-label={modalTitle()}
            class="modal-card island-shell"
          >
            <div class="modal-head">
              <h2 class="modal-title display-title">{modalTitle()}</h2>
              <button
                type="button"
                onClick={props.onClose}
                disabled={props.isRunning()}
                class="btn-soft"
              >
                {props.closeLabel}
              </button>
            </div>

            <ul class="modal-step-list">
              <For each={props.steps()}>
                {(step) => (
                  <Show
                    when={step.status !== 'separator'}
                    fallback={
                      <li>
                        <hr class="section-separator" />
                      </li>
                    }
                  >
                    <li class="modal-step">
                      <span
                        classList={{
                          'step-indicator': true,
                          'step-running': step.status === 'running',
                          'step-success': step.status === 'success',
                          'step-warning': step.status === 'warning',
                          'step-error': step.status === 'error',
                        }}
                      >
                        {step.status === 'running'
                          ? '…'
                          : step.status === 'success'
                            ? '✓'
                            : step.status === 'warning'
                              ? '⚠'
                              : '×'}
                      </span>
                      <div class="modal-step-copy">
                        <p class="modal-step-message">{step.message}</p>
                        <Show when={step.detail}>
                          <p class="modal-step-detail">
                            {step.detail}
                          </p>
                        </Show>
                      </div>
                    </li>
                  </Show>
                )}
              </For>
            </ul>
          </div>
        </div>
      </Portal>
    </Show>
  )
}
