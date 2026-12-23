import { getRouteApi } from '@tanstack/react-router'
import { Download, ExternalLink, Pencil, Trash2 } from 'lucide-react'
import type { ColumnDef } from '../components/DataList'
import ListPage from '../components/ListPage'
import type { FilterField } from '../utils/filters'
import type { ListSearch } from '../utils/listSearch'
import { canEdit, useMe } from '../api/auth'
import { useScripts } from '../api/fleet'
import { clientList } from '../utils/clientList'
import { deleteScripts, downloadScript } from '../api/actions'
import { confirmAction, runAction } from '../utils/feedback'

const route = getRouteApi('/scripts/')

function askDelete(rows: Script[]) {
  confirmAction({
    title: rows.length === 1 ? `Delete "${rows[0].name}"?` : `Delete ${rows.length} scripts?`,
    description: 'Runs already waiting on devices are called off. Past results stay on the devices\' pages.',
    confirmLabel: 'Delete',
    run: () => deleteScripts(rows.map((s) => s.id)),
    done: rows.length === 1 ? 'Script deleted.' : 'Scripts deleted.',
  })
}

export type Script = {
  id: number
  name: string
  platform: 'macOS' | 'Windows'
  created_at: string
  updated_at: string
}

const columns: ColumnDef<Script>[] = [
  { key: 'name', label: 'Name', width: 'minmax(260px, 3fr)' },
  { key: 'platform', label: 'Platform', width: 'minmax(120px, 1fr)' },
  { key: 'created_at', label: 'Added', width: 'minmax(150px, 1fr)', format: 'date' },
  { key: 'updated_at', label: 'Last Updated', width: 'minmax(150px, 1fr)', format: 'relative' },
]

const filterFields: FilterField[] = [{ id: 'platform', label: 'Platform', options: ['macOS', 'Windows'].map((p) => ({ value: p, label: p })) }]

export default function ScriptsPage() {
  const search = route.useSearch()
  const navigate = route.useNavigate()
  const setSearch = (patch: ListSearch) => navigate({ search: (prev) => ({ ...prev, ...patch }), replace: true })
  const editable = canEdit(useMe().data)

  const scripts = useScripts()
  const all: Script[] = (scripts.data ?? []).map((s) => ({ ...s, platform: s.name.endsWith('.ps1') ? 'Windows' : 'macOS' }))
  const { rows, total, matching } = clientList(all, search, (s) => [s.name], { platform: (s, v) => s.platform === v })

  return (
    <ListPage
      title="Scripts"
      add={editable ? { label: 'Add Script', onClick: () => navigate({ to: '/scripts/new' }) } : undefined}
      selectable={editable}
      exportAs={{ name: 'scripts.csv', rows: matching }}
      search={search}
      setSearch={setSearch}
      searchHint="Search by name"
      filterFields={filterFields}
      columns={columns}
      rows={rows}
      total={total}
      loading={scripts.isPending}
      error={scripts.error}
      noun="scripts"
      emptyHint="Scripts you upload show here."
      onRowClick={(r) => navigate({ to: '/scripts/$id', params: { id: String(r.id) } })}
      rowActions={(r) => [
        { label: 'Open', icon: ExternalLink, onSelect: () => navigate({ to: '/scripts/$id', params: { id: String(r.id) } }) },
        ...(editable ? [{ label: 'Edit', icon: Pencil, onSelect: () => navigate({ to: '/scripts/$id/edit', params: { id: String(r.id) } }) }] : []),
        { label: 'Download', icon: Download, onSelect: () => runAction(() => downloadScript(r.id, r.name)) },
        ...(editable ? [{ label: 'Delete', icon: Trash2, destructive: true, onSelect: () => askDelete([r]) }] : []),
      ]}
      bulkActions={editable ? (sel) => [{ label: 'Delete', icon: Trash2, destructive: true, onSelect: () => askDelete(sel) }] : undefined}
    />
  )
}
