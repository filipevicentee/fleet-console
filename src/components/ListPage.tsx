import { useState, type ReactNode } from 'react'
import { CirclePlus } from 'lucide-react'
import type { MenuItem } from './ActionMenu'
import { Button } from './Button'
import DataList, { type ColumnDef, type Row, type RowId } from './DataList'
import BackCrumb, { type ParentPath } from './BackCrumb'
import FilterButton from './FilterButton'
import ListControls from './ListControls'
import { saveCsv } from '../utils/csv'
import { runAction } from '../utils/feedback'
import type { FilterField, Filters } from '../utils/filters'
import type { ListSearch } from '../utils/listSearch'
import { PAGE_SIZES } from '../utils/pagination'

type Props<T extends Row> = {
  title: string
  parent?: { label: string; to: ParentPath } // shows "Parent › Title" above the title
  description?: string
  toolbar?: ReactNode // tabs, between the title and the table
  tab?: string // the one shown: what is ticked on one tab is not on the next
  filterFields?: FilterField[] // what the list can be filtered by; none = no filter button
  defaultFilters?: Filters // set until the user changes them
  searchHint?: string // what the search looks at, shown in the empty box
  selectable?: boolean // checkbox column; default on
  // Orange "Add ..." button at the end of the controls.
  add?: { label: string; onClick: () => void }
  link?: { label: ReactNode; icon: ReactNode; onClick: () => void } // a second, outlined button before "add"
  // The file Export saves, for the lists where one is of use (src/exports).
  exportAs?: { name: string; text: () => string | Promise<string> }
  search: ListSearch
  setSearch: (patch: ListSearch) => void
  columns: ColumnDef<T>[]
  rows: T[]
  total: number
  loading?: boolean
  error?: unknown // shown in place of the rows
  getId?: (row: T) => RowId
  rowActions?: (row: T) => MenuItem[]
  bulkActions?: (selected: T[]) => MenuItem[]
  onRowClick?: (row: T) => void
  // Name of the things listed, for the empty state ("devices").
  noun: string
  emptyHint: string
  emptyIcon?: ReactNode
}

// A list page as in the Figma frames: title, filter/search/export controls, the table and pagination.
export default function ListPage<T extends Row>({ title, parent, description, toolbar, tab, filterFields, defaultFilters, searchHint, selectable = true, add, link, exportAs, search, setSearch, columns, rows, total, noun, emptyHint, error, loading, ...list }: Props<T>) {
  const { page = 1, perPage = PAGE_SIZES[0], q = '' } = search
  const filtered = !!filterFields?.some((f) => search.filters?.[f.id]?.length)
  const nothingMatches = [q && `Nothing matches "${q}"`, filtered && (q ? 'with these filters' : 'Nothing matches these filters')].filter(Boolean).join(' ')

  const [exporting, setExporting] = useState('') // the file being made: another tab has one of its own
  const save = async ({ name, text }: NonNullable<typeof exportAs>) => {
    setExporting(name)
    await runAction(async () => saveCsv(name, await text()))
    setExporting((current) => (current === name ? '' : current))
  }

  return (
    <div className="flex h-full min-h-0 flex-col gap-2.5 p-6">
      {parent && <BackCrumb parent={parent} title={title} />}
      <div className="flex flex-wrap items-center justify-between gap-2">
        <h1 className="text-xl text-text-1">{title}</h1>
        <ListControls
          search={q}
          placeholder={searchHint}
          filter={
            filterFields && (
              <FilterButton
                fields={filterFields}
                filters={search.filters ?? defaultFilters ?? {}}
                // Cleared filters stay in the address where the list starts with some of its own.
                onChange={(next) => setSearch({ filters: defaultFilters || Object.keys(next).length ? next : undefined, page: undefined })}
              />
            )
          }
          onSearchChange={(next) => setSearch({ q: next || undefined, page: undefined })}
          onExport={exportAs && (() => save(exportAs))}
          exporting={!!exporting && exporting === exportAs?.name}
          exportDisabled={loading || !!error}
          actions={
            (add || link) && (
              <>
              {link && (
                <Button variant="outlined" size="sm" icon={link.icon} onClick={link.onClick}>
                  {link.label}
                </Button>
              )}
              {add && (
              <button
                type="button"
                onClick={add.onClick}
                className="flex h-8 shrink-0 cursor-pointer items-center justify-center gap-2 rounded-lg bg-accent px-3 text-xs text-white transition hover:bg-accent-hover"
              >
                <CirclePlus className="size-4" strokeWidth={1.5} />
                {add.label}
              </button>
              )}
              </>
            )
          }
        />
      </div>
      {description && <p className="max-w-3xl text-sm text-text-3">{description}</p>}
      {toolbar}

      <DataList
        key={tab}
        {...list}
        loading={loading}
        rows={error ? [] : rows}
        columns={columns}
        selectable={selectable}
        emptyTitle={error ? 'Could not load from Fleet' : nothingMatches ? `No ${noun} match` : `No ${noun} yet`}
        emptyDescription={error ? (error instanceof Error ? error.message : String(error)) : nothingMatches ? `${nothingMatches}.` : emptyHint}
        pagination={{
          page,
          perPage,
          total,
          onPageChange: (p) => setSearch({ page: p > 1 ? p : undefined }),
          onPerPageChange: (n) => setSearch({ perPage: n === PAGE_SIZES[0] ? undefined : n, page: undefined }),
        }}
      />
    </div>
  )
}
