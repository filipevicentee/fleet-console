import { Link } from '@tanstack/react-router'
import { Menu, Moon, PanelLeftClose, PanelLeftOpen, Search, Sun, X } from 'lucide-react'
import { LogoMark, LogoWordmark } from './Logo'
import { useDarkMode } from '../utils/theme'

const iconButton = '-m-1 rounded-md p-1 text-text-3 transition hover:bg-active/60 hover:text-text-1 cursor-pointer'

export default function TopBar({ collapsed, onToggleCollapsed, drawerOpen, onToggleDrawer }: {
  collapsed: boolean
  onToggleCollapsed: () => void
  drawerOpen: boolean
  onToggleDrawer: () => void
}) {
  const [dark, toggleDark] = useDarkMode()

  return (
    <header className="relative flex h-12 w-full shrink-0 items-center">
      <div
        className={`flex h-full shrink-0 items-center gap-3 overflow-hidden pr-3 pl-4 transition-[width,padding] duration-200 ease-in-out lg:gap-2 ${collapsed ? 'lg:w-15 lg:pl-4' : 'lg:w-56 lg:pl-5'}`}
      >
        <button
          className={`${iconButton} lg:hidden`}
          onClick={onToggleDrawer}
          aria-label={drawerOpen ? 'Close menu' : 'Open menu'}
          aria-expanded={drawerOpen}
        >
          {drawerOpen ? <X className="size-5" strokeWidth={1.5} /> : <Menu className="size-5" strokeWidth={1.5} />}
        </button>

        <Link to="/" aria-label="iNDiE Fleet home" className="flex items-center gap-2">
          <LogoMark />
          <span className={`flex items-center gap-1 transition-opacity ${collapsed ? 'lg:opacity-0' : ''}`}>
            <LogoWordmark />
            <span className="font-brand text-xl leading-none font-black text-[#461203] tracking-tighter">FLEET</span>
          </span>
        </Link>
      </div>

      <div className="flex min-w-0 flex-1 items-center justify-between gap-4 pr-4">
        {/* Kept even when the button is hidden, so the search stays between the two sides */}
        <div className="flex shrink-0">
          <button
            onClick={onToggleCollapsed}
            aria-label={collapsed ? 'Expand menu' : 'Collapse menu'}
            title={collapsed ? 'Expand menu' : 'Collapse menu'}
            className={`${iconButton} hidden lg:block`}
          >
            {collapsed ? <PanelLeftOpen className="size-5" strokeWidth={1.5} /> : <PanelLeftClose className="size-5" strokeWidth={1.5} />}
          </button>
        </div>

        {/* Global search: not wired to anything yet */}
        <label className="hidden h-7 w-[472px] min-w-0 shrink items-center justify-between gap-2 rounded-lg border border-border bg-bg px-4 transition focus-within:border-accent focus-within:ring-2 focus-within:ring-active md:flex">
          <input
            type="search"
            aria-label="Search everything"
            placeholder="Search"
            className="min-w-0 flex-1 bg-transparent text-sm font-light text-text-1 outline-none placeholder:text-text-3 [&::-webkit-search-cancel-button]:hidden"
          />
          <Search className="size-4 shrink-0 text-text-3" strokeWidth={1.5} />
        </label>

        <div className="flex shrink-0 items-center gap-4">
          <button onClick={toggleDark} aria-label={dark ? 'Switch to light mode' : 'Switch to dark mode'} className={iconButton}>
            {dark ? <Sun className="size-5" strokeWidth={1.5} /> : <Moon className="size-5" strokeWidth={1.5} />}
          </button>
          {/* Avatar placeholder until sign-in exists */}
          <span aria-hidden className="block size-7 shrink-0 rounded-full bg-bg" />
        </div>
      </div>
    </header>
  )
}
