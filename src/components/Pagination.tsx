import { ChevronDown, ChevronLeft, ChevronRight } from 'lucide-react'
import ActionMenu from './ActionMenu'
import { PAGE_SIZES, pageWindow } from '../utils/pagination'

export type PaginationProps = {
  page: number // 1-based
  perPage: number
  total: number
  onPageChange: (page: number) => void
  onPerPageChange?: (perPage: number) => void
}

const square = 'flex size-8 shrink-0 items-center justify-center rounded-lg text-xs transition'

export default function Pagination({ page, perPage, total, onPageChange, onPerPageChange }: PaginationProps) {
  const totalPages = Math.max(1, Math.ceil(total / perPage))
  const current = Math.min(Math.max(1, page), totalPages)
  const start = total === 0 ? 0 : (current - 1) * perPage + 1
  const end = Math.min(current * perPage, total)

  return (
    <nav aria-label="Pagination" className="flex items-center justify-between gap-4">
      {onPerPageChange ? (
        <ActionMenu
          label="Rows per page"
          heading="Rows per page"
          align="left"
          items={PAGE_SIZES.map((n) => ({ label: `1 - ${n}`, checked: n === perPage, onSelect: () => onPerPageChange(n) }))}
          className="flex h-8 cursor-pointer items-center gap-4 rounded-lg border border-border bg-bg px-3 text-xs whitespace-nowrap text-text-1 transition hover:bg-hover"
        >
          1 - {perPage}
          <ChevronDown className="size-4 text-text-3" strokeWidth={1.5} />
        </ActionMenu>
      ) : (
        <span />
      )}

      <div className="flex items-center gap-4">
        <span className="text-xs whitespace-nowrap text-text-1">
          {start}-{end} <span className="text-text-3">/ {total}</span>
        </span>

        <div className="flex items-center gap-1">
          <button
            type="button"
            aria-label="Previous page"
            disabled={current <= 1}
            onClick={() => onPageChange(current - 1)}
            className={`${square} cursor-pointer text-text-1 hover:bg-hover disabled:cursor-not-allowed disabled:text-text-3 disabled:hover:bg-transparent`}
          >
            <ChevronLeft className="size-4" strokeWidth={1.5} />
          </button>

          {/* On a phone there is only room for the page itself, between the arrows. */}
          {pageWindow(current, totalPages).map((p, i) =>
            p === null ? (
              <span key={`gap-${i}`} aria-hidden className={`${square} text-text-3 max-sm:hidden`}>...</span>
            ) : p === current ? (
              <span key={p} aria-current="page" className={`${square} bg-text-4 text-text-1`}>{p}</span>
            ) : (
              <button
                key={p}
                type="button"
                aria-label={`Page ${p}`}
                onClick={() => onPageChange(p)}
                className={`${square} cursor-pointer text-text-3 hover:bg-hover hover:text-text-1 max-sm:hidden`}
              >
                {p}
              </button>
            ),
          )}

          <button
            type="button"
            aria-label="Next page"
            disabled={current >= totalPages}
            onClick={() => onPageChange(current + 1)}
            className={`${square} cursor-pointer text-text-1 hover:bg-hover disabled:cursor-not-allowed disabled:text-text-3 disabled:hover:bg-transparent`}
          >
            <ChevronRight className="size-4" strokeWidth={1.5} />
          </button>
        </div>
      </div>
    </nav>
  )
}
