import { useEffect, useRef, useState, type ReactNode } from 'react'
import { FileDown, Search } from 'lucide-react'

type Props = {
  search: string
  onSearchChange: (q: string) => void
  placeholder?: string // what the search looks at
  filter?: ReactNode // the filter button, before the search box
  onExport?: () => void
  exporting?: boolean // the file is being made
  exportDisabled?: boolean
  actions?: ReactNode // extra buttons after Export
}

const outlined = 'flex h-8 shrink-0 cursor-pointer items-center justify-center rounded-lg border border-border bg-bg text-text-3 transition hover:bg-hover hover:text-text-1'

// Filter button (on lists that have filters), search box and Export (where a file is of use), as in the Figma list pages. The search is sent
// 400 ms after the last keystroke. On a phone the filter and the search have a row of their own, the buttons the next one.
export default function ListControls({ search, onSearchChange, placeholder = 'Search', filter, onExport, exporting, exportDisabled, actions }: Props) {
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
    <div className="ml-auto flex min-w-0 items-center gap-2 max-sm:w-full max-sm:flex-col max-sm:items-stretch">
      <div className="flex min-w-0 items-center gap-2">
        {filter}

        <label className="flex h-8 w-64 min-w-0 items-center justify-between gap-2 rounded-lg border border-border bg-bg px-4 transition focus-within:border-accent focus-within:ring-2 focus-within:ring-active max-sm:flex-1">
          <input
            type="search"
            aria-label="Search"
            placeholder={placeholder}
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
      </div>

      {(onExport || actions) && (
        <div className="flex shrink-0 items-center gap-2 max-sm:flex-wrap max-sm:*:grow">
          {onExport && (
            <button type="button" onClick={onExport} disabled={exportDisabled || exporting} className={`${outlined} gap-2.5 px-3 text-sm disabled:cursor-default disabled:opacity-50`}>
              <FileDown className="size-4" strokeWidth={1.5} />
              {exporting ? 'Exporting…' : 'Export'}
            </button>
          )}

          {actions}
        </div>
      )}
    </div>
  )
}
