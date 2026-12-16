import type { ReactNode } from 'react'
import { Link } from '@tanstack/react-router'
import { ChevronRight, PackageOpen, type LucideIcon } from 'lucide-react'
import { StatusBadge, type BadgeMap } from './Badge'
import EmptyState from './EmptyState'
import Pagination, { type PaginationProps } from './Pagination'
import Thumbnail from './Thumbnail'
import { formatDate, getValue } from '../utils/format'

type Row = Record<string, unknown>

type GridTextDef = {
  key: string
  staticValue?: string
  suffix?: string
  format?: 'date'
}

type GridConfig<T extends Row> = {
  image?: { key: string; altKey?: string; variant?: 'avatar' | 'cover' }
  // Large and faint behind the card, on its left side, about two thirds of it showing.
  icon?: (row: T) => LucideIcon | undefined
  texts: [GridTextDef, (GridTextDef | null)?, (GridTextDef | null)?]
  badges?: { key: string; format?: BadgeMap }[]
}

type Props<T extends Row> = {
  rows: T[]
  config: GridConfig<T>
  idKey?: string
  getHref?: (row: T) => string // makes the whole card a link
  emptyTitle?: string
  emptyDescription?: string
  emptyIcon?: ReactNode
  pagination?: PaginationProps
}

function gridText(row: Row, def?: GridTextDef | null) {
  if (!def) return null
  const raw = getValue(row, def.key) ?? def.staticValue
  if (raw === null || raw === undefined || raw === '') return null
  const text = def.format === 'date' ? formatDate(raw as string) : String(raw)
  return text + (def.suffix ?? '')
}

export default function DataGrid<T extends Row>({
  rows,
  config,
  idKey = 'id',
  getHref,
  emptyTitle = 'Nothing here',
  emptyDescription = 'No results were found.',
  emptyIcon = <PackageOpen className="size-5 text-text-3" />,
  pagination,
}: Props<T>) {
  const [first, second, third] = config.texts
  const cover = config.image?.variant === 'cover'

  return (
    <div className="flex flex-col gap-6">
      <div className="grid grid-cols-1 gap-4 md:grid-cols-2 lg:grid-cols-3">
        {rows.map((row, idx) => {
          const id = row[idKey]
          const title = gridText(row, first)
          const src = config.image ? (getValue(row, config.image.key) as string | null) : null
          const alt = config.image?.altKey ? String(getValue(row, config.image.altKey) ?? '') : ''
          const Icon = config.icon?.(row)
          const href = getHref?.(row)

          return (
            <div key={String(id ?? idx)} className="group relative isolate overflow-hidden rounded-2xl border border-border bg-bg transition hover:bg-hover">
              {Icon && (
                <Icon
                  aria-hidden
                  strokeWidth={1.25}
                  className="pointer-events-none absolute top-1/2 -left-10 -z-10 size-30 -translate-y-1/2 text-text-3 opacity-15 transition group-hover:opacity-25"
                />
              )}

              {href && <Link to={href} className="absolute inset-0 z-10 rounded-2xl focus-visible:ring-2 focus-visible:ring-active focus-visible:outline-none" aria-label={title ?? undefined} />}

              {config.image && cover && <Thumbnail src={src} alt={alt} className="aspect-4/3 w-full border-b border-border" />}

              <div className={`flex items-start gap-4 p-4 ${cover ? '' : 'h-32'} ${Icon ? 'pl-24' : ''}`}>
                {config.image && !cover && <Thumbnail src={src} alt={alt} className="size-8 rounded-full" />}

                <div className="flex min-w-0 flex-1 flex-col items-start gap-0.5 text-sm">
                  <div className="max-w-full truncate text-text-1">{title ?? '-'}</div>
                  <div className="line-clamp-2 max-w-full text-text-3">{gridText(row, second)}</div>

                  {config.badges && (
                    <div className="my-1 flex flex-wrap gap-2">
                      {config.badges.map((b) => {
                        const value = getValue(row, b.key)
                        return value ? <StatusBadge key={b.key} value={value} map={b.format} /> : null
                      })}
                    </div>
                  )}

                  <div className="max-w-full truncate text-text-1">{gridText(row, third)}</div>
                </div>

                {href && <ChevronRight className="size-5 shrink-0 text-text-3 transition-transform group-hover:translate-x-1 group-hover:text-text-1" strokeWidth={1.5} />}
              </div>
            </div>
          )
        })}

        {rows.length === 0 && (
          <div className="col-span-full">
            <EmptyState bordered icon={emptyIcon} title={emptyTitle} description={emptyDescription} />
          </div>
        )}
      </div>

      {pagination && <Pagination {...pagination} />}
    </div>
  )
}
