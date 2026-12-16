import { useEffect, type ReactNode } from 'react'
import { TriangleAlert } from 'lucide-react'
import { Button } from './Button'

export default function Modal({ open, onClose, children }: { open: boolean; onClose: () => void; children: ReactNode }) {
  useEffect(() => {
    if (!open) return
    const onKey = (e: KeyboardEvent) => e.key === 'Escape' && onClose()
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [open, onClose])

  return (
    <div
      className={`fixed inset-0 z-100 flex items-center justify-center p-4 transition-[visibility] ${open ? 'visible' : 'pointer-events-none invisible'}`}
      role="dialog"
      aria-modal="true"
      aria-hidden={!open}
    >
      <div
        className={`absolute inset-0 bg-black/40 transition-[opacity,backdrop-filter] dark:bg-black/80 ${open ? 'opacity-100 backdrop-blur-sm' : 'opacity-0 backdrop-blur-none'}`}
        onClick={onClose}
      />
      <div className={`relative w-full max-w-md origin-center rounded-2xl border border-border bg-bg p-6 shadow-md transition-[opacity,scale] ${open ? 'scale-100 opacity-100' : 'scale-95 opacity-0'}`}>
        {children}
      </div>
    </div>
  )
}

export function ModalTitle({ children }: { children: ReactNode }) {
  return <h3 className="text-lg text-text-1">{children}</h3>
}

export function ModalDescription({ children }: { children: ReactNode }) {
  return <div className="text-sm text-text-3">{children}</div>
}

export function ModalActions({ children }: { children: ReactNode }) {
  return <div className="mt-6 flex justify-end gap-3">{children}</div>
}

export function ConfirmDialog({ open, title, description, confirmLabel = 'Delete', loading = false, onConfirm, onClose }: {
  open: boolean
  title: string
  description: string
  confirmLabel?: string
  loading?: boolean
  onConfirm: () => void
  onClose: () => void
}) {
  return (
    <Modal open={open} onClose={onClose}>
      <div className="flex gap-4">
        <div className="flex size-10 shrink-0 items-center justify-center rounded-full bg-destructive/10">
          <TriangleAlert className="size-5 text-destructive" />
        </div>
        <div className="flex flex-col gap-1">
          <ModalTitle>{title}</ModalTitle>
          <ModalDescription>{description}</ModalDescription>
        </div>
      </div>
      <ModalActions>
        <Button variant="outlined" size="sm" onClick={onClose} disabled={loading}>Cancel</Button>
        <Button variant="red" size="sm" onClick={onConfirm} isLoading={loading}>{confirmLabel}</Button>
      </ModalActions>
    </Modal>
  )
}
