import { useCallback, useEffect, useLayoutEffect, useRef, useState, type CSSProperties, type ReactNode, type RefObject } from 'react'
import { createPortal } from 'react-dom'
import { Check, type LucideIcon } from 'lucide-react'
import type { Edges, MenuAt } from '../utils/menu'

export type MenuItem = {
  label: string
  icon?: LucideIcon
  onSelect: () => void
  destructive?: boolean
  disabled?: boolean
  checked?: boolean
}

const CLOSE_MS = 150
const EDGE = 8 // kept free at the sides of the window
// The menu grows out of the corner it was opened from (written out whole, so Tailwind generates them).
const ORIGIN: Record<string, string> = { 'down-right': 'origin-top-right', 'down-left': 'origin-top-left', 'up-right': 'origin-bottom-right', 'up-left': 'origin-bottom-left' }

// The menu itself. It is drawn in a portal with fixed positioning, so it is never clipped by a scrolling table or
// a rounded container. Closing (`open` off) fades it out first; `onClosed` then takes it off the page.
function MenuPanel({ open, at, gap = 0, align, items, label, heading, button, onClose, onEscape, onClosed }: {
  open: boolean
  at: Edges
  gap?: number
  align: 'left' | 'right'
  items: MenuItem[]
  label: string
  heading?: ReactNode
  button?: RefObject<HTMLElement | null> // a click on it is not a click outside
  onClose: () => void
  onEscape: () => void
  onClosed: () => void
}) {
  const [shown, setShown] = useState(false)
  const [style, setStyle] = useState<CSSProperties>({})
  const menuRef = useRef<HTMLDivElement>(null)

  useLayoutEffect(() => {
    if (!open || !menuRef.current) return
    const { offsetHeight: h, offsetWidth: w } = menuRef.current
    const below = window.innerHeight - at.bottom
    setStyle({
      ...(below < h + EDGE && at.top > below ? { bottom: window.innerHeight - at.top + gap } : { top: at.bottom + gap }),
      ...(align === 'right' ? { right: window.innerWidth - at.right } : { left: Math.max(EDGE, Math.min(at.left, window.innerWidth - w - EDGE)) }),
    })
    menuRef.current.querySelector<HTMLButtonElement>('button:not(:disabled)')?.focus({ preventScroll: true })
    // One frame at the closed look, so the browser has something to animate from.
    const frame = requestAnimationFrame(() => setShown(true))
    return () => cancelAnimationFrame(frame)
  }, [open, at, gap, align])

  useEffect(() => {
    if (open) return
    const timer = window.setTimeout(onClosed, CLOSE_MS)
    return () => window.clearTimeout(timer)
  }, [open, onClosed])

  useEffect(() => {
    if (!open) return
    const onDown = (e: MouseEvent) => {
      const t = e.target as Node
      if (!menuRef.current?.contains(t) && !button?.current?.contains(t)) onClose()
    }
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        // Only the menu: a window it was opened in listens further out, and stays.
        e.stopPropagation()
        onEscape()
      } else if (e.key === 'ArrowDown' || e.key === 'ArrowUp') {
        e.preventDefault()
        const all = [...(menuRef.current?.querySelectorAll<HTMLButtonElement>('button:not(:disabled)') ?? [])]
        const here = all.indexOf(document.activeElement as HTMLButtonElement)
        all[(here + (e.key === 'ArrowDown' ? 1 : -1) + all.length) % all.length]?.focus()
      }
    }
    document.addEventListener('mousedown', onDown)
    document.addEventListener('keydown', onKey)
    window.addEventListener('resize', onClose)
    window.addEventListener('scroll', onClose, true)
    return () => {
      document.removeEventListener('mousedown', onDown)
      document.removeEventListener('keydown', onKey)
      window.removeEventListener('resize', onClose)
      window.removeEventListener('scroll', onClose, true)
    }
  }, [open, button, onClose, onEscape])

  const up = style.bottom !== undefined
  const visible = open && shown
  return createPortal(
    <div
      ref={menuRef}
      role="menu"
      aria-label={label}
      style={{ position: 'fixed', ...style }}
      onClick={(e) => e.stopPropagation()}
      onContextMenu={(e) => {
        e.preventDefault()
        e.stopPropagation()
      }}
      className={`z-100 flex w-max max-w-72 min-w-52 flex-col gap-0.5 rounded-lg border border-border bg-bg p-1 text-text-1 shadow-md transition-[opacity,scale] duration-150 ease-out ${ORIGIN[`${up ? 'up' : 'down'}-${align}`]} ${visible ? 'scale-100 opacity-100' : 'pointer-events-none scale-95 opacity-0'}`}
    >
      {heading && <div className="px-2 py-1.5 text-xs text-text-3">{heading}</div>}
      {items.map((item) => (
        <button
          key={item.label}
          type="button"
          role="menuitem"
          disabled={item.disabled}
          onClick={() => {
            onClose()
            item.onSelect()
          }}
          className={`flex w-full cursor-pointer items-center gap-2 rounded-md px-2 py-1.5 text-left text-sm transition focus-visible:bg-hover focus-visible:outline-none disabled:cursor-not-allowed disabled:opacity-50 ${item.destructive ? 'text-destructive hover:bg-hover' : 'hover:bg-hover'}`}
        >
          {item.icon && <item.icon className="size-4 shrink-0" strokeWidth={1.5} />}
          <span className="flex-1 truncate">{item.label}</span>
          {item.checked && <Check className="size-4 shrink-0" />}
        </button>
      ))}
    </div>,
    document.body,
  )
}

// A button with a menu.
export default function ActionMenu({ items, label, heading, disabled = false, align = 'right', className, children }: {
  items: MenuItem[]
  label: string
  heading?: ReactNode
  disabled?: boolean
  align?: 'left' | 'right'
  className: string
  children: ReactNode
}) {
  const [at, setAt] = useState<Edges | null>(null) // set while the menu is on the page
  const [open, setOpen] = useState(false)
  const buttonRef = useRef<HTMLButtonElement>(null)
  const close = useCallback(() => setOpen(false), [])
  const escape = useCallback(() => {
    setOpen(false)
    buttonRef.current?.focus()
  }, [])
  const closed = useCallback(() => setAt(null), [])

  return (
    <>
      <button
        ref={buttonRef}
        type="button"
        aria-label={label}
        title={label}
        aria-haspopup="menu"
        aria-expanded={open}
        disabled={disabled}
        onClick={(e) => {
          e.stopPropagation()
          if (!open) setAt(e.currentTarget.getBoundingClientRect())
          setOpen(!open)
        }}
        className={className}
      >
        {children}
      </button>
      {at && <MenuPanel open={open} at={at} gap={4} align={align} items={items} label={label} heading={heading} button={buttonRef} onClose={close} onEscape={escape} onClosed={closed} />}
    </>
  )
}

function PointMenu({ at, label, onClosed }: { at: MenuAt; label: string; onClosed: () => void }) {
  const [open, setOpen] = useState(true)
  const [before] = useState(() => document.activeElement as HTMLElement | null)
  const close = useCallback(() => setOpen(false), [])
  const escape = useCallback(() => {
    setOpen(false)
    before?.focus({ preventScroll: true })
  }, [before])
  return <MenuPanel open={open} at={at} align="left" items={at.items} label={label} onClose={close} onEscape={escape} onClosed={onClosed} />
}

// The same menu at the pointer, for a right click (see menuAt). `onClosed` must keep its identity.
export function ContextMenu({ at, label, onClosed }: { at: MenuAt | null; label: string; onClosed: () => void }) {
  return at && <PointMenu key={at.key} at={at} label={label} onClosed={onClosed} />
}
