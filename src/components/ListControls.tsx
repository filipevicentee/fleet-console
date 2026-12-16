import { useEffect, useRef, useState, type ReactNode } from 'react'
import { FileDown, Search, SlidersHorizontal } from 'lucide-react'

type Props = {
  search: string
  onSearchChange: (q: string) => void
  // Filters are not built yet: without a handler the button only shows.
  onFiltersClick?: () => void
  onExport?: () => void
  actions?: ReactNode // extra buttons after Export
}

const outlined = 'flex h-8 shrink-0 cursor-pointer items-center rounded-lg border border-border bg-bg text-text-3 transition hover:bg-hover hover:text-text-1'

// Filter button, search box and Export, as in the Figma list pages. The search is sent
// 400 ms after the last keystroke.
export default function ListControls({ search, onSearchChange, onFiltersClick, onExport, actions }: Props) {
  const [text, setText] = useState(search)
  const [synced, setSynced] = useState(search)
  const timer = useRef<ReturnType<typeof setTimeout>>(undefined)

  // Follow a search changed from outside (back button, a link with ?q=).
  if (search !== synced) {
    setSynced(search)
    setText(search)
  }

  useEffect(() => () => clearTimeout(timer.current), [])

  const change = (q: string) => {
    setText(q)
    clearTimeout(timer.current)
    timer.current = setTimeout(() => onSearchChange(q.trim()), 400)
  }

  return (
    <div className="flex min-w-0 items-center gap-2">
      <button type="button" aria-label="Filters" title="Filters" onClick={onFiltersClick} className={`${outlined} w-8 justify-center`}>
        <SlidersHorizontal className="size-4" strokeWidth={1.5} />
      </button>

      <label className="flex h-8 w-64 min-w-0 items-center justify-between gap-2 rounded-lg border border-border bg-bg px-4 transition focus-within:border-accent focus-within:ring-2 focus-within:ring-active">
        <input
          type="search"
          aria-label="Search"
          placeholder="Search"
          value={text}
          onChange={(e) => change(e.target.value)}
          onKeyDown={(e) => {
            if (e.key === 'Enter') {
              clearTimeout(timer.current)
              onSearchChange(text.trim())
            }
          }}
          className="min-w-0 flex-1 bg-transparent text-sm font-light text-text-1 outline-none placeholder:text-text-3 [&::-webkit-search-cancel-button]:hidden"
        />
        <Search className="size-4 shrink-0 text-text-3" strokeWidth={1.5} />
      </label>

      {onExport && (
        <button type="button" onClick={onExport} className={`${outlined} gap-2.5 px-3 text-sm`}>
          <FileDown className="size-4" strokeWidth={1.5} />
          Export
        </button>
      )}

      {actions}
    </div>
  )
}
