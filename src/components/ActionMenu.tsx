import { useCallback, useEffect, useLayoutEffect, useRef, useState, type CSSProperties, type ReactNode } from 'react'
import { createPortal } from 'react-dom'
import { Check, type LucideIcon } from 'lucide-react'

export type MenuItem = {
  label: string
  icon?: LucideIcon
  onSelect: () => void
  destructive?: boolean
  disabled?: boolean
  checked?: boolean
}

const CLOSE_MS = 150
// The menu grows out of the corner next to the button (written out whole, so Tailwind generates them).
const ORIGIN: Record<string, string> = { 'down-right': 'origin-top-right', 'down-left': 'origin-top-left', 'up-right': 'origin-bottom-right', 'up-left': 'origin-bottom-left' }

// A button with a menu. The menu is drawn in a portal with fixed positioning, so it is never
// clipped by a scrolling table or a rounded container around the button.
export default function ActionMenu({ items, label, heading, disabled = false, align = 'right', className, children }: {
  items: MenuItem[]
  label: string
  heading?: string
  disabled?: boolean
  align?: 'left' | 'right'
  className: string
  children: ReactNode
}) {
  // `open`: the menu is on the page; `shown`: it is (or is animating to) visible. Closing fades it out first.
  const [open, setOpen] = useState(false)
  const [shown, setShown] = useState(false)
  const [style, setStyle] = useState<CSSProperties>({})
  const buttonRef = useRef<HTMLButtonElement>(null)
  const menuRef = useRef<HTMLDivElement>(null)
  const closeTimer = useRef<number | undefined>(undefined)

  const close = useCallback(() => {
    setShown(false)
    window.clearTimeout(closeTimer.current)
    closeTimer.current = window.setTimeout(() => setOpen(false), CLOSE_MS)
  }, [])
  const openMenu = () => {
    window.clearTimeout(closeTimer.current)
    setOpen(true)
  }
  useEffect(() => () => window.clearTimeout(closeTimer.current), [])

  useLayoutEffect(() => {
    if (!open || !buttonRef.current || !menuRef.current) return
    const r = buttonRef.current.getBoundingClientRect()
    const h = menuRef.current.offsetHeight
    const below = window.innerHeight - r.bottom
    setStyle({
      ...(below < h + 8 && r.top > below ? { bottom: window.innerHeight - r.top + 4 } : { top: r.bottom + 4 }),
      ...(align === 'right' ? { right: window.innerWidth - r.right } : { left: r.left }),
    })
    menuRef.current.querySelector<HTMLButtonElement>('button:not(:disabled)')?.focus()
    // One frame at the closed look, so the browser has something to animate from.
    const frame = requestAnimationFrame(() => setShown(true))
    return () => cancelAnimationFrame(frame)
  }, [open, align])

  useEffect(() => {
    if (!open) return
    const onDown = (e: MouseEvent) => {
      const t = e.target as Node
      if (!menuRef.current?.contains(t) && !buttonRef.current?.contains(t)) close()
    }
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        close()
        buttonRef.current?.focus()
      }
    }
    document.addEventListener('mousedown', onDown)
    document.addEventListener('keydown', onKey)
    window.addEventListener('resize', close)
    window.addEventListener('scroll', close, true)
    return () => {
      document.removeEventListener('mousedown', onDown)
      document.removeEventListener('keydown', onKey)
      window.removeEventListener('resize', close)
      window.removeEventListener('scroll', close, true)
    }
  }, [open, close])

  return (
    <>
      <button
        ref={buttonRef}
        type="button"
        aria-label={label}
        title={label}
        aria-haspopup="menu"
        aria-expanded={shown}
        disabled={disabled}
        onClick={(e) => {
          e.stopPropagation()
          if (open && shown) close()
          else openMenu()
        }}
        className={className}
      >
        {children}
      </button>

      {open &&
        createPortal(
          <div
            ref={menuRef}
            role="menu"
            aria-label={label}
            style={{ position: 'fixed', ...style }}
            onClick={(e) => e.stopPropagation()}
            className={`z-100 flex w-52 flex-col gap-0.5 rounded-lg border border-border bg-bg p-1 text-text-1 shadow-md transition-[opacity,scale] duration-150 ease-out ${ORIGIN[`${style.top === undefined ? 'up' : 'down'}-${align}`]} ${shown ? 'scale-100 opacity-100' : 'pointer-events-none scale-95 opacity-0'} ${style.top === undefined && style.bottom === undefined ? 'invisible' : ''}`}
          >
            {heading && <div className="px-2 py-1.5 text-xs text-text-3">{heading}</div>}
            {items.map((item) => (
              <button
                key={item.label}
                type="button"
                role="menuitem"
                disabled={item.disabled}
                onClick={() => {
                  close()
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
        )}
    </>
  )
}
