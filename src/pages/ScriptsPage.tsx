import { getRouteApi } from '@tanstack/react-router'
import { Download, Trash2 } from 'lucide-react'
import type { ColumnDef } from '../components/DataList'
import ListPage from '../components/ListPage'
import type { FilterField } from '../utils/filters'
import type { ListSearch } from '../utils/listSearch'
import { canEdit, useMe } from '../api/auth'
import { askDeleteScripts, saveScripts, scriptSearchText, useScriptActions, useScriptList, type ScriptRow } from '../lists/scripts'
import { clientList } from '../utils/clientList'

const route = getRouteApi('/scripts/')

const columns: ColumnDef<ScriptRow>[] = [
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

  const { all, loading, error } = useScriptList()
  const rowActions = useScriptActions()
  const { rows, total } = clientList(all, search, scriptSearchText, { platform: (s, v) => s.platform === v })

  return (
    <ListPage
      title="Scripts"
      add={editable ? { label: 'Add Script', onClick: () => navigate({ to: '/scripts/new' }) } : undefined}
      search={search}
      setSearch={setSearch}
      searchHint="Search by name"
      filterFields={filterFields}
      columns={columns}
      rows={rows}
      total={total}
      loading={loading}
      error={error}
      noun="scripts"
      emptyHint="Scripts you upload show here."
      onRowClick={(r) => navigate({ to: '/scripts/$id', params: { id: String(r.id) } })}
      rowActions={rowActions}
      bulkActions={(sel) => [
        { label: 'Download', icon: Download, onSelect: () => saveScripts(sel) },
        ...(editable ? [{ label: 'Delete', icon: Trash2, destructive: true, onSelect: () => askDeleteScripts(sel) }] : []),
      ]}
    />
  )
}
