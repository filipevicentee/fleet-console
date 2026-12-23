import { getRouteApi } from '@tanstack/react-router'
import { Trash2 } from 'lucide-react'
import type { ColumnDef } from '../components/DataList'
import ListPage from '../components/ListPage'
import type { FilterField, Matchers } from '../utils/filters'
import type { ListSearch } from '../utils/listSearch'
import { appSearchText, askRemoveApps, useAppActions, useAppList, type AppRow } from '../lists/apps'
import Badge from '../components/Badge'
import { clientList } from '../utils/clientList'

const route = getRouteApi('/app-catalog/')

const offeredTo = (a: AppRow) => a.groups.join(', ') || 'Every device'

const columns: ColumnDef<AppRow>[] = [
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
const matchers: Matchers<AppRow> = {
  platform: (a, v) => a.platform === v,
  group: (a, v) => (v === EVERY_DEVICE ? a.all_groups : !a.all_groups && a.group_ids.includes(Number(v))),
}

export default function AppCatalogPage() {
  const search = route.useSearch()
  const navigate = route.useNavigate()
  const setSearch = (patch: ListSearch) => navigate({ search: (prev) => ({ ...prev, ...patch }), replace: true })

  const { all, groups, loading, error } = useAppList()
  const rowActions = useAppActions()
  const { rows, total, matching } = clientList(all, search, appSearchText, matchers)
  const filterFields: FilterField[] = [
    { id: 'platform', label: 'Platform', options: ['macOS', 'Windows'].map((p) => ({ value: p, label: p })) },
    { id: 'group', label: 'Offered to', options: [...groups.map((g) => ({ value: String(g.id), label: g.name })), { value: EVERY_DEVICE, label: 'Every device' }] },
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
      loading={loading}
      error={error}
      noun="apps"
      emptyHint="Apps you add to the catalog show here."
      onRowClick={(r) => navigate({ to: '/app-catalog/$id', params: { id: String(r.id) } })}
      rowActions={rowActions}
      bulkActions={(sel) => [{ label: 'Remove', icon: Trash2, destructive: true, onSelect: () => askRemoveApps(sel) }]}
    />
  )
}
