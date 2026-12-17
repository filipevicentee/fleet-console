import type { ReactNode } from 'react'
import { CirclePlus } from 'lucide-react'
import type { MenuItem } from './ActionMenu'
import { Button } from './Button'
import DataList, { type ColumnDef, type Row, type RowId } from './DataList'
import BackCrumb, { type ParentPath } from './BackCrumb'
import ListControls from './ListControls'
import { exportColumns } from '../utils/exportColumns'
import type { ListSearch } from '../utils/listSearch'
import { PAGE_SIZES } from '../utils/pagination'

type Props<T extends Row> = {
  title: string
  parent?: { label: string; to: ParentPath } // shows "Parent › Title" above the title
  description?: string
  noExport?: boolean
  toolbar?: ReactNode // filters or tabs, between the title and the table
  selectable?: boolean // checkbox column; default on
  // Orange "Add ..." button at the end of the controls.
  add?: { label: string; onClick: () => void }
  link?: { label: string; icon: ReactNode; onClick: () => void } // a second, outlined button before "add"
  exportName: string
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
export default function ListPage<T extends Row>({ title, parent, description, noExport, toolbar, selectable = true, add, link, exportName, search, setSearch, columns, rows, total, noun, emptyHint, error, ...list }: Props<T>) {
  const { page = 1, perPage = PAGE_SIZES[0], q = '' } = search

  return (
    <div className="flex h-full min-h-0 flex-col gap-2.5 p-6">
      {parent && <BackCrumb parent={parent} title={title} />}
      <div className="flex flex-wrap items-center justify-between gap-2">
        <h1 className="text-xl text-text-1">{title}</h1>
        <ListControls
          search={q}
          onSearchChange={(next) => setSearch({ q: next || undefined, page: undefined })}
          onExport={noExport ? undefined : () => exportColumns(exportName, columns, rows)}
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
                className="flex h-8 shrink-0 cursor-pointer items-center gap-2 rounded-lg bg-accent px-3 text-xs text-white transition hover:bg-accent-hover"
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
        {...list}
        rows={error ? [] : rows}
        columns={columns}
        selectable={selectable}
        emptyTitle={error ? 'Could not load from Fleet' : q ? `No ${noun} match` : `No ${noun} yet`}
        emptyDescription={error ? (error instanceof Error ? error.message : String(error)) : q ? `Nothing matches "${q}".` : emptyHint}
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
