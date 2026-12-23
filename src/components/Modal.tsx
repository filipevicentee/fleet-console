import { useContext, useEffect, useState, type ReactNode } from 'react'
import { TriangleAlert } from 'lucide-react'
import { Button } from './Button'
import { Closing } from '../utils/presence'

// Matches the transition below (Tailwind's default 150ms), with a little to spare.
const CLOSE_MS = 200

// Most dialogs are shown with `{x && <Dialog />}`: they arrive already open and leave at once, which gives a
// transition nothing to animate. Wrapped in this, a dialog that goes away stays on screen while it fades out.
export function ModalPresence({ children }: { children: ReactNode }) {
  const [last, setLast] = useState<ReactNode>(children)
  const [closing, setClosing] = useState(false)
  if (children && children !== last) {
    setLast(children)
    setClosing(false)
  } else if (!children && last && !closing) {
    setClosing(true)
  }
  useEffect(() => {
    if (!closing) return
    const t = setTimeout(() => {
      setLast(null)
      setClosing(false)
    }, CLOSE_MS)
    return () => clearTimeout(t)
  }, [closing])
  return <Closing.Provider value={closing}>{last}</Closing.Provider>
}

// `top`: at the top of the screen with little room around, for a window whose lower half a phone's keyboard covers.
export default function Modal({ open, wide, top, onClose, children }: { open: boolean; wide?: boolean; top?: boolean; onClose: () => void; children: ReactNode }) {
  const closing = useContext(Closing)
  const shown = open && !closing
  useEffect(() => {
    if (!shown) return
    const onKey = (e: KeyboardEvent) => e.key === 'Escape' && onClose()
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [shown, onClose])

  // `starting:` is where a dialog that arrives already open animates from.
  return (
    <div
      className={`fixed inset-0 z-100 flex ${top ? 'items-start' : 'items-center'} justify-center p-4 transition-[visibility] ${shown ? 'visible' : 'pointer-events-none invisible'}`}
      role="dialog"
      aria-modal="true"
      aria-hidden={!shown}
    >
      <div
        className={`absolute inset-0 bg-black/40 transition-[opacity,backdrop-filter] dark:bg-black/80 ${shown ? 'opacity-100 backdrop-blur-sm starting:opacity-0 starting:backdrop-blur-none' : 'opacity-0 backdrop-blur-none'}`}
        onClick={onClose}
      />
      <div
        className={`relative w-full ${wide ? 'max-w-2xl' : 'max-w-md'} origin-center rounded-2xl border border-border bg-bg ${top ? 'p-3' : 'p-6'} shadow-md transition-[opacity,scale] ${shown ? 'scale-100 opacity-100 starting:scale-95 starting:opacity-0' : 'scale-95 opacity-0'}`}
      >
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
  return <div className="mt-6 flex flex-wrap justify-end gap-3">{children}</div>
}

export function ConfirmDialog({ open, title, description, confirmLabel = 'Delete', keepLabel = 'Cancel', loading = false, onConfirm, onClose }: {
  open: boolean
  title: string
  description: string
  confirmLabel?: string
  keepLabel?: string // the button that closes it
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
        <Button variant="outlined" size="sm" onClick={onClose} disabled={loading}>{keepLabel}</Button>
        <Button variant="red" size="sm" onClick={onConfirm} isLoading={loading}>{confirmLabel}</Button>
      </ModalActions>
    </Modal>
  )
}
