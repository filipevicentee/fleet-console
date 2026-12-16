import { getRouteApi } from '@tanstack/react-router'
import { Download, ExternalLink, Pencil, Trash2 } from 'lucide-react'
import type { ColumnDef } from '../components/DataList'
import ListPage from '../components/ListPage'
import type { ListSearch } from '../utils/listSearch'
import { useScripts } from '../api/fleet'
import { clientList } from '../utils/clientList'
import { todo } from './placeholder'

const route = getRouteApi('/scripts/')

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

export default function ScriptsPage() {
  const search = route.useSearch()
  const navigate = route.useNavigate()
  const setSearch = (patch: ListSearch) => navigate({ search: (prev) => ({ ...prev, ...patch }), replace: true })

  const scripts = useScripts()
  const all: Script[] = (scripts.data ?? []).map((s) => ({ ...s, platform: s.name.endsWith('.ps1') ? 'Windows' : 'macOS' }))
  const { rows, total } = clientList(all, search, (s) => [s.name])

  return (
    <ListPage
      title="Scripts"
      add={{ label: 'Add Script', onClick: () => navigate({ to: '/scripts/new' }) }}
      exportName="scripts.csv"
      search={search}
      setSearch={setSearch}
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
        { label: 'Edit', icon: Pencil, onSelect: () => navigate({ to: '/scripts/$id/edit', params: { id: String(r.id) } }) },
        { label: 'Download', icon: Download, onSelect: todo },
        { label: 'Delete', icon: Trash2, destructive: true, onSelect: todo },
      ]}
      bulkActions={() => [{ label: 'Delete', icon: Trash2, destructive: true, onSelect: todo }]}
    />
  )
}
