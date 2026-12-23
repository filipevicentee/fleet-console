import { useEffect } from 'react'
import NavLinks from './NavLinks'

// Inline drawer from lg up: 224px open, 60px collapsed (icons only).
export default function Drawer({ collapsed }: { collapsed: boolean }) {
  return (
    <nav
      aria-label="Main"
      className={`hidden shrink-0 flex-col gap-0.5 overflow-x-hidden overflow-y-auto p-3 transition-[width] duration-200 ease-in-out lg:flex ${collapsed ? 'w-15' : 'w-56'}`}
    >
      <NavLinks collapsed={collapsed} />
    </nav>
  )
}

// Slide-over drawer below lg, opened from the menu button in the top bar.
export function MobileDrawer({ open, onClose }: { open: boolean; onClose: () => void }) {
  useEffect(() => {
    if (!open) return
    const html = document.documentElement
    const previous = html.style.overflow
    html.style.overflow = 'hidden'
    const onKey = (e: KeyboardEvent) => e.key === 'Escape' && onClose()
    document.addEventListener('keydown', onKey)
    return () => {
      html.style.overflow = previous
      document.removeEventListener('keydown', onKey)
    }
  }, [open, onClose])

  return (
    <>
      <div
        aria-hidden
        onClick={onClose}
        className={`fixed top-12 left-0 z-50 h-full w-full touch-none bg-black/40 backdrop-blur-sm transition lg:hidden dark:bg-black/80 ${open ? 'opacity-100' : 'pointer-events-none opacity-0'}`}
      />
      <nav
        aria-label="Main"
        inert={!open}
        className={`fixed top-12 left-0 z-50 flex h-[calc(100%-3rem)] w-56 flex-col bg-linear-to-b from-gradient to-white transition lg:hidden ${open ? 'translate-x-0' : '-translate-x-full'}`}
      >
        {/* Inward curve where the drawer meets the overlay, like the content card's corner */}
        <span
          aria-hidden
          className={`pointer-events-none absolute top-0 left-full size-4 bg-[radial-gradient(circle_at_100%_100%,transparent_16px,var(--color-gradient)_16.5px)] transition-opacity ${open ? 'opacity-100' : 'opacity-0'}`}
        />
        <div className="flex h-full flex-col gap-0.5 overflow-y-auto overscroll-contain p-3">
          <NavLinks onNavigate={onClose} />
        </div>
      </nav>
    </>
  )
}
