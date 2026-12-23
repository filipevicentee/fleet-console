import { useCallback, useState, type ReactNode } from 'react'
import { Ellipsis, PackageOpen } from 'lucide-react'
import ActionMenu, { ContextMenu, type MenuItem } from './ActionMenu'
import { StatusBadge, type BadgeMap } from './Badge'
import Checkbox from './Checkbox'
import EmptyState from './EmptyState'
import Pagination, { type PaginationProps } from './Pagination'
import PageLoading from './PageLoading'
import Thumbnail from './Thumbnail'
import { formatBytes, formatDate, formatDateTime, formatRelative, getValue } from '../utils/format'
import { menuAt, type MenuAt } from '../utils/menu'

export type Row = Record<string, unknown>
export type RowId = string | number

export type ColumnDef<T extends Row = Row> = {
  key: string
  label: string
  // A CSS grid track, e.g. "minmax(200px, 2fr)" or "120px". Default: minmax(120px, 1fr).
  width?: string
  format?: 'date' | 'datetime' | 'relative' | 'boolean' | 'image' | 'bytes'
  badge?: BadgeMap
  // Custom cell; wins over format and badge.
  render?: (row: T) => ReactNode
  // Text for CSV export when the cell is custom.
  exportValue?: (row: T) => unknown
}

type Props<T extends Row> = {
  rows: T[]
  columns: ColumnDef<T>[]
  getId?: (row: T) => RowId
  // Checkbox column; the selection is reset when the rows on screen change.
  selectable?: boolean
  // Menu in each row's last column, and on a right click anywhere on the row.
  rowActions?: (row: T) => MenuItem[]
  // Menu in the header's last column, for the selected rows.
  bulkActions?: (selected: T[]) => MenuItem[]
  onRowClick?: (row: T) => void
  // False for a row with nothing to open: a click then does nothing.
  canOpen?: (row: T) => boolean
  loading?: boolean
  emptyTitle?: string
  emptyDescription?: string
  emptyIcon?: ReactNode
  pagination?: PaginationProps
}

const CHECK_COL = '48px'
const MENU_COL = '48px'

function Cell<T extends Row>({ col, row }: { col: ColumnDef<T>; row: T }) {
  if (col.render) return col.render(row)
  const value = getValue(row, col.key)

  if (col.format === 'image') return <Thumbnail src={value as string | null} className="size-5 rounded border border-border" />
  if (value === null || value === undefined || value === '') return <span className="text-text-3">-</span>
  if (col.badge) return <StatusBadge value={value} map={col.badge} />

  switch (col.format) {
    case 'date': return formatDate(value)
    case 'datetime': return <span title={formatDateTime(value)}>{formatDateTime(value)}</span>
    case 'relative': return <span title={formatDateTime(value)}>{formatRelative(value)}</span>
    case 'boolean': return value ? 'Yes' : 'No'
    case 'bytes': return formatBytes(value)
    default: return Array.isArray(value) ? value.join(', ') : String(value)
  }
}

const menuButton = 'flex size-6 cursor-pointer items-center justify-center rounded-md text-text-3 transition hover:bg-hover hover:text-text-1 disabled:cursor-not-allowed disabled:opacity-40 disabled:hover:bg-transparent'

export default function DataList<T extends Row>({
  rows,
  columns,
  getId = (row) => row.id as RowId,
  selectable = false,
  rowActions,
  bulkActions,
  onRowClick,
  canOpen = () => true,
  loading = false,
  emptyTitle = 'Nothing here',
  emptyDescription = 'No results were found.',
  emptyIcon = <PackageOpen className="size-5" strokeWidth={1.5} />,
  pagination,
}: Props<T>) {
  const [picked, setPicked] = useState<Set<RowId>>(() => new Set())
  const [menu, setMenu] = useState<MenuAt | null>(null)
  const menuClosed = useCallback(() => setMenu(null), [])
  const ids = rows.map(getId)
  // Only rows still on screen count as selected (a new page or search drops the rest).
  const selectedRows = rows.filter((r) => picked.has(getId(r)))
  const allSelected = rows.length > 0 && selectedRows.length === rows.length
  const someSelected = selectedRows.length > 0 && !allSelected

  const hasMenuCol = Boolean(rowActions || bulkActions)
  const template = [selectable && CHECK_COL, ...columns.map((c) => c.width ?? 'minmax(120px, 1fr)'), hasMenuCol && MENU_COL]
    .filter(Boolean)
    .join(' ')

  const toggle = (id: RowId, on: boolean) =>
    setPicked((prev) => {
      const next = new Set([...prev].filter((p) => ids.includes(p)))
      if (on) next.add(id)
      else next.delete(id)
      return next
    })

  const bulkItems = bulkActions && selectedRows.length > 0 ? bulkActions(selectedRows) : []

  return (
    <div className="flex min-h-0 flex-1 flex-col gap-2.5">
      <div className="flex min-h-0 flex-1 flex-col overflow-hidden rounded-2xl border border-border bg-bg">
        <div className="flex min-h-0 flex-1 flex-col overflow-auto">
          <div role="table" aria-rowcount={rows.length} className="flex min-w-fit flex-col">
            <div
              role="row"
              className="sticky top-0 z-10 grid border-b border-border bg-hover text-xs text-text-3"
              style={{ gridTemplateColumns: template }}
            >
              {selectable && (
                <div role="columnheader" className="flex items-center justify-center py-2">
                  <Checkbox
                    label={allSelected ? 'Deselect all' : 'Select all'}
                    checked={allSelected}
                    indeterminate={someSelected}
                    disabled={rows.length === 0}
                    onChange={(on) => setPicked(on ? new Set(ids) : new Set())}
                  />
                </div>
              )}
              {columns.map((c, i) => (
                <div
                  key={c.key}
                  role="columnheader"
                  className={`flex min-w-0 items-center px-4 py-2 ${i > 0 || selectable ? 'border-l border-border' : ''}`}
                >
                  <span className="truncate">{c.label}</span>
                </div>
              ))}
              {hasMenuCol && (
                <div role="columnheader" className="flex items-center justify-center border-l border-border py-1">
                  {bulkActions ? (
                    <ActionMenu
                      label={selectedRows.length ? `Actions for ${selectedRows.length} selected` : 'Select rows to act on them'}
                      heading={`${selectedRows.length} selected`}
                      items={bulkItems}
                      disabled={bulkItems.length === 0}
                      className={menuButton}
                    >
                      <Ellipsis className="size-4" />
                    </ActionMenu>
                  ) : (
                    <span className="sr-only">Actions</span>
                  )}
                </div>
              )}
            </div>

            {!loading &&
              rows.map((row) => {
                const id = getId(row)
                const isPicked = picked.has(id)
                const opens = onRowClick && canOpen(row)
                return (
                  <div
                    key={String(id)}
                    role="row"
                    aria-selected={selectable ? isPicked : undefined}
                    onClick={opens ? () => onRowClick(row) : undefined}
                    onContextMenu={rowActions ? (e) => setMenu(menuAt(e, id, rowActions(row))) : undefined}
                    className={`grid items-center border-b border-border text-sm text-text-1 transition last:border-b-0 ${isPicked ? 'bg-active/30' : menu?.row === id ? 'bg-hover' : 'hover:bg-hover'} ${opens ? 'cursor-pointer' : ''}`}
                    style={{ gridTemplateColumns: template }}
                  >
                    {selectable && (
                      // Ticking a row or opening its menu must not also open the row.
                      <div role="cell" className="flex items-center justify-center py-3" onClick={(e) => e.stopPropagation()}>
                        <Checkbox label="Select row" checked={isPicked} onChange={(on) => toggle(id, on)} />
                      </div>
                    )}
                    {columns.map((c) => (
                      <div key={c.key} role="cell" className="min-w-0 truncate px-4 py-3">
                        <Cell col={c} row={row} />
                      </div>
                    ))}
                    {hasMenuCol && (
                      <div role="cell" className="flex items-center justify-center" onClick={(e) => e.stopPropagation()}>
                        {rowActions && (
                          <ActionMenu label="Row actions" items={rowActions(row)} className={menuButton}>
                            <Ellipsis className="size-4" />
                          </ActionMenu>
                        )}
                      </div>
                    )}
                  </div>
                )
              })}
          </div>

          {loading && (
            <div className="flex flex-1 items-center justify-center">
              <PageLoading />
            </div>
          )}
          {!loading && rows.length === 0 && (
            <div className="flex flex-1 items-center justify-center py-6">
              <EmptyState icon={emptyIcon} title={emptyTitle} description={emptyDescription} />
            </div>
          )}
        </div>
      </div>

      {pagination && <Pagination {...pagination} />}
      <ContextMenu at={menu} label="Row actions" onClosed={menuClosed} />
    </div>
  )
}
