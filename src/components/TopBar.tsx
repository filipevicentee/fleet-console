import { Link } from '@tanstack/react-router'
import { Menu, Moon, PanelLeftClose, PanelLeftOpen, Sun, X } from 'lucide-react'
import { SearchBar, SearchButton } from './GlobalSearch'
import { LogoMark, LogoWordmark } from './Logo'
import { useDarkMode } from '../utils/theme'
import UserMenu from './UserMenu'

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
            <span className="max-sm:hidden">
              <LogoWordmark />
            </span>
            <span className="font-brand text-xl leading-none font-black tracking-tighter text-[#461203] dark:text-text-1">FLEET</span>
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

        <SearchBar />

        <div className="flex shrink-0 items-center gap-4">
          <SearchButton className={`${iconButton} mr-1 md:hidden`} />
          <button onClick={toggleDark} aria-label={dark ? 'Switch to light mode' : 'Switch to dark mode'} className={iconButton}>
            {dark ? <Sun className="size-5" strokeWidth={1.5} /> : <Moon className="size-5" strokeWidth={1.5} />}
          </button>
          <UserMenu />
        </div>
      </div>
    </header>
  )
}
