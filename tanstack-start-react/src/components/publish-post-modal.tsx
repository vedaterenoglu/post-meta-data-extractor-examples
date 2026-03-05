import { AlertTriangle, CheckCircle2, LoaderCircle, XCircle } from 'lucide-react'

import { Badge } from '#/components/ui/badge'
import { Button } from '#/components/ui/button'
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from '#/components/ui/dialog'
import { Separator } from '#/components/ui/separator'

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
  isOpen: boolean
  steps: PublishStep[]
  isRunning: boolean
  title: string
  titleDone: string
  titleError: string
  closeLabel: string
  onClose: () => void
}

function stepBadge(step: PublishStep) {
  if (step.status === 'running') {
    return (
      <Badge className="h-6 rounded-full bg-slate-600 px-2 text-slate-100 hover:bg-slate-600">
        <LoaderCircle className="size-3 animate-spin" />
      </Badge>
    )
  }

  if (step.status === 'success') {
    return (
      <Badge className="h-6 rounded-full bg-emerald-600 px-2 text-emerald-100 hover:bg-emerald-600">
        <CheckCircle2 className="size-3" />
      </Badge>
    )
  }

  if (step.status === 'warning') {
    return (
      <Badge className="h-6 rounded-full bg-amber-500 px-2 text-slate-950 hover:bg-amber-500">
        <AlertTriangle className="size-3" />
      </Badge>
    )
  }

  return (
    <Badge className="h-6 rounded-full bg-rose-600 px-2 text-rose-100 hover:bg-rose-600">
      <XCircle className="size-3" />
    </Badge>
  )
}

export function PublishPostModal({
  isOpen,
  steps,
  isRunning,
  title,
  titleDone,
  titleError,
  closeLabel,
  onClose,
}: PublishPostModalProps) {
  const hasError = steps.some((step) => step.status === 'error')

  const modalTitle = hasError
    ? titleError
    : !isRunning && steps.length > 0
      ? titleDone
      : title

  return (
    <Dialog
      open={isOpen}
      onOpenChange={(nextOpen) => {
        if (!nextOpen && !isRunning) {
          onClose()
        }
      }}
    >
      <DialogContent
        showCloseButton={false}
        className="max-w-3xl gap-0 overflow-hidden border-white/20 bg-slate-900/95 p-0 text-slate-100 backdrop-blur"
      >
        <DialogHeader className="border-b border-white/15 px-5 py-4">
          <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
            <DialogTitle className="text-2xl leading-tight font-semibold text-slate-100">
              {modalTitle}
            </DialogTitle>
            <DialogDescription className="sr-only">
              Metadata extraction and publish status steps.
            </DialogDescription>
            <Button
              variant="outline"
              onClick={onClose}
              disabled={isRunning}
              className="border-white/40 bg-transparent text-slate-100 hover:bg-white/10 hover:text-slate-100"
            >
              {closeLabel}
            </Button>
          </div>
        </DialogHeader>

        <div className="px-4 py-4">
          <div className="overflow-hidden rounded-xl border border-white/20">
            {steps.map((step, index) => {
              if (step.status === 'separator') {
                return (
                  <div key={`separator-${index}`} className="bg-slate-900/70 px-4 py-1.5">
                    <Separator className="bg-white/15" />
                  </div>
                )
              }

              return (
                <div
                  key={`${step.status}-${step.message}-${index}`}
                  className="border-b border-white/10 bg-slate-900/60 px-4 py-3 last:border-b-0"
                >
                  <div className="flex items-start gap-3">
                    {stepBadge(step)}
                    <div className="min-w-0">
                      <p className="text-base font-medium text-slate-100">{step.message}</p>
                      {step.detail ? (
                        <p className="mt-1 break-words text-sm text-slate-400">{step.detail}</p>
                      ) : null}
                    </div>
                  </div>
                </div>
              )
            })}
          </div>
        </div>
      </DialogContent>
    </Dialog>
  )
}
