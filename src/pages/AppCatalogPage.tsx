import { getRouteApi } from '@tanstack/react-router'
import { ExternalLink, FileUp, Pencil, Trash2 } from 'lucide-react'
import type { ColumnDef } from '../components/DataList'
import ListPage from '../components/ListPage'
import type { ListSearch } from '../utils/listSearch'
import { useApps } from '../api/fleet'
import { clientList } from '../utils/clientList'
import { deleteApps } from '../api/actions'
import { confirmAction } from '../utils/feedback'

const route = getRouteApi('/app-catalog/')

function askRemove(rows: CatalogApp[]) {
  confirmAction({
    title: rows.length === 1 ? `Remove "${rows[0].name}"?` : `Remove ${rows.length} apps?`,
    description: 'Installs still waiting are called off. Nothing is uninstalled from devices.',
    confirmLabel: 'Remove',
    run: () => deleteApps(rows.map((a) => a.id)),
    done: rows.length === 1 ? 'App removed.' : 'Apps removed.',
  })
}

export type CatalogApp = {
  id: number
  name: string
  platform: 'macOS' | 'Windows'
  version: string | null
  size: number | null // bytes of the fallback file
  groups: string[] // offered to; empty = every device
  source: 'link' | 'link_file' | 'file'
}

const columns: ColumnDef<CatalogApp>[] = [
  { key: 'name', label: 'App', width: 'minmax(220px, 2fr)' },
  { key: 'platform', label: 'Platform', width: 'minmax(110px, 0.8fr)' },
  { key: 'version', label: 'Version', width: 'minmax(110px, 0.8fr)' },
  { key: 'size', label: 'Size', width: '100px', format: 'bytes' },
  {
    key: 'groups',
    label: 'Offered To',
    width: 'minmax(160px, 1.4fr)',
    render: (a) => (a.groups.length ? a.groups.join(', ') : 'Every device'),
    exportValue: (a) => (a.groups.length ? a.groups.join(', ') : 'Every device'),
  },
  {
    key: 'source',
    label: 'Installed From',
    width: 'minmax(140px, 1fr)',
    badge: {
      link: { label: 'Link', color: 'blue' },
      link_file: { label: 'Link, then file', color: 'blue' },
      file: { label: 'File', color: 'gray' },
    },
  },
]

export default function AppCatalogPage() {
  const search = route.useSearch()
  const navigate = route.useNavigate()
  const setSearch = (patch: ListSearch) => navigate({ search: (prev) => ({ ...prev, ...patch }), replace: true })

  const apps = useApps()
  const groupName = (id: number) => apps.data?.groups?.find((g) => g.id === id)?.name
  const all: CatalogApp[] = (apps.data?.apps ?? []).map((a) => ({
    id: a.id,
    name: a.name,
    platform: a.platform === 'windows' ? 'Windows' : 'macOS',
    version: a.version || null,
    size: a.has_file ? a.size : null,
    groups: a.all_groups ? [] : a.group_ids.map(groupName).filter((n): n is string => !!n),
    source: a.url && a.has_file ? 'link_file' : a.url ? 'link' : 'file',
  }))
  const { rows, total } = clientList(all, search, (a) => [a.name, ...a.groups])

  return (
    <ListPage
      title="Apps"
      add={{ label: 'Add App', onClick: () => navigate({ to: '/app-catalog/new' }) }}
      exportName="apps.csv"
      search={search}
      setSearch={setSearch}
      columns={columns}
      rows={rows}
      total={total}
      loading={apps.isPending}
      error={apps.error}
      noun="apps"
      emptyHint="Apps you add to the catalog show here."
      onRowClick={(r) => navigate({ to: '/app-catalog/$id', params: { id: String(r.id) } })}
      rowActions={(r) => [
        { label: 'Open', icon: ExternalLink, onSelect: () => navigate({ to: '/app-catalog/$id', params: { id: String(r.id) } }) },
        { label: 'Edit', icon: Pencil, onSelect: () => navigate({ to: '/app-catalog/$id/edit', params: { id: String(r.id) } }) },
        { label: 'Replace file', icon: FileUp, onSelect: () => navigate({ to: '/app-catalog/$id/edit', params: { id: String(r.id) } }) },
        { label: 'Remove', icon: Trash2, destructive: true, onSelect: () => askRemove([r]) },
      ]}
      bulkActions={(sel) => [{ label: 'Remove', icon: Trash2, destructive: true, onSelect: () => askRemove(sel) }]}
    />
  )
}
