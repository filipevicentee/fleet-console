import { getRouteApi } from '@tanstack/react-router'
import { ExternalLink, FileUp, Pencil, Trash2 } from 'lucide-react'
import type { ColumnDef } from '../components/DataList'
import ListPage from '../components/ListPage'
import type { FilterField, Matchers } from '../utils/filters'
import type { ListSearch } from '../utils/listSearch'
import { currentVersionText, useApps } from '../api/fleet'
import Badge from '../components/Badge'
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
  group_ids: number[]
  all_groups: boolean
  required: boolean
  hidden: boolean
  source: 'link' | 'link_file' | 'file'
  installed: number // devices that have it, by Fleet's software inventory
  behind: number // of those, on an older version than the current one
  on_versions: string // "4.41.105: 12, 4.40.2: 3"
  verified: boolean
}

const offeredTo = (a: CatalogApp) => a.groups.join(', ') || 'Every device'

const columns: ColumnDef<CatalogApp>[] = [
  { key: 'name', label: 'App', width: 'minmax(220px, 2fr)' },
  { key: 'platform', label: 'Platform', width: 'minmax(110px, 0.8fr)' },
  {
    key: 'version', label: 'Current Version', width: 'minmax(130px, 0.9fr)',
    render: (a) => (a.verified ? a.version : <span className="text-text-3">{a.version}</span>),
  },
  {
    key: 'installed', label: 'Devices', width: 'minmax(170px, 1.2fr)',
    render: (a) =>
      a.installed === 0 ? <span className="text-text-3">-</span> : (
        <span className="flex min-w-0 items-center gap-2" title={a.on_versions}>
          <span className="truncate">{a.installed} installed</span>
          {a.behind > 0 && <Badge color="yellow">{a.behind} behind</Badge>}
        </span>
      ),
    exportValue: (a) => `${a.installed} installed, ${a.behind} behind (${a.on_versions})`,
  },
  {
    key: 'groups',
    label: 'Offered To',
    width: 'minmax(160px, 1.4fr)',
    render: (a) => (
      <span className="flex min-w-0 items-center gap-2">
        <span className="truncate">{offeredTo(a)}</span>
        {a.required && <Badge color="blue">Required</Badge>}
        {a.hidden && <Badge>Hidden</Badge>}
      </span>
    ),
    exportValue: (a) => `${offeredTo(a)}${a.required ? ' (required)' : ''}${a.hidden ? ' (hidden on devices)' : ''}`,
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

const EVERY_DEVICE = 'all'
const matchers: Matchers<CatalogApp> = {
  platform: (a, v) => a.platform === v,
  group: (a, v) => (v === EVERY_DEVICE ? a.all_groups : !a.all_groups && a.group_ids.includes(Number(v))),
}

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
    version: currentVersionText(a),
    verified: a.version_state === 'verified' || !a.version_state,
    size: a.has_file ? a.size : null,
    groups: a.all_groups ? [] : a.group_ids.map(groupName).filter((n): n is string => !!n),
    group_ids: a.group_ids,
    all_groups: a.all_groups,
    required: !!a.required,
    hidden: !!a.hidden,
    source: a.url && a.has_file ? 'link_file' : a.url ? 'link' : 'file',
    installed: a.devices_installed ?? 0,
    behind: a.devices_behind ?? 0,
    on_versions: (a.versions ?? []).map((v) => `${v.version || 'no version'}: ${v.devices}`).join(', '),
  }))
  const { rows, total, matching } = clientList(all, search, (a) => [a.name], matchers)
  const filterFields: FilterField[] = [
    { id: 'platform', label: 'Platform', options: ['macOS', 'Windows'].map((p) => ({ value: p, label: p })) },
    { id: 'group', label: 'Offered to', options: [...(apps.data?.groups ?? []).map((g) => ({ value: String(g.id), label: g.name })), { value: EVERY_DEVICE, label: 'Every device' }] },
  ]

  return (
    <ListPage
      title="Apps"
      add={{ label: 'Add App', onClick: () => navigate({ to: '/app-catalog/new' }) }}
      exportAs={{ name: 'apps.csv', rows: matching }}
      search={search}
      setSearch={setSearch}
      searchHint="Search by name"
      filterFields={filterFields}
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
