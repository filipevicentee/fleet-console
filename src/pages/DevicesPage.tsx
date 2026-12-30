import { getRouteApi } from '@tanstack/react-router'
import { FileTerminal, Network, RefreshCw, Trash2 } from 'lucide-react'
import { deleteHosts } from '../api/actions'
import { canEdit, useMe } from '../api/auth'
import { hostSearchText } from '../api/fleet'
import type { ColumnDef } from '../components/DataList'
import ListPage from '../components/ListPage'
import { devicesCsv } from '../exports/devices'
import { refetchDevices, useDeviceActions, useDeviceList, type Device } from '../lists/devices'
import { clientList } from '../utils/clientList'
import { contains, LAST_OPTIONS, matchesTime, OVER_OPTIONS, type FilterField, type Matchers } from '../utils/filters'
import type { ListSearch } from '../utils/listSearch'
import { askRunScript, changeGroup, confirmAction } from '../utils/feedback'

const route = getRouteApi('/devices/')

const columns: ColumnDef<Device>[] = [
  { key: 'display_name', label: 'Host Name', width: 'minmax(220px, 2fr)' },
  { key: 'platform_label', label: 'Platform', width: '110px' },
  { key: 'group', label: 'Group', width: 'minmax(140px, 1fr)' },
  { key: 'used_by', label: 'User', width: 'minmax(220px, 1.6fr)' },
  {
    key: 'status',
    label: 'Status',
    width: '120px',
    badge: {
      online: { label: 'Online', color: 'green' },
      offline: { label: 'Offline', color: 'gray' },
      new: { label: 'New', color: 'blue' },
      missing: { label: 'Missing', color: 'red' },
    },
  },
  { key: 'seen_time', label: 'Last Contact', width: 'minmax(150px, 1fr)', format: 'relative' },
]

const names = (list: Device[]) => {
  const shown = list.slice(0, 8).map((d) => d.display_name)
  return list.length > shown.length ? `${shown.join(', ')} and ${list.length - shown.length} more` : shown.join(', ')
}
function askDelete(list: Device[]) {
  const one = list.length === 1
  confirmAction({
    title: one ? `Delete ${list[0].display_name}?` : `Delete ${list.length} devices?`,
    description: one
      ? 'It is removed from Fleet and its recovery key goes to the archive. If its agent is still installed, it comes back as a new device.'
      : `${names(list)}. They are removed from Fleet and their recovery keys go to the archive. A device whose agent is still installed comes back as a new device.`,
    confirmLabel: 'Delete',
    run: () => deleteHosts(list.map((d) => d.id)),
    done: one ? `${list[0].display_name} deleted.` : `${list.length} devices deleted.`,
  })
}

const NO_GROUP = 'none'
const NO_USER = '' // cannot be typed in the field
const matchers: Matchers<Device> = {
  user: (d, v) => (v === NO_USER ? !d.used_by : contains(d.used_by, v)),
  platform: (d, v) => d.platform_label === v,
  group: (d, v) => (v === NO_GROUP ? d.group_id === null : d.group_id === Number(v)),
  status: (d, v) => d.status === v,
  contact: (d, v) => matchesTime(d.seen_time, v),
}

export default function DevicesPage() {
  const search = route.useSearch()
  const navigate = route.useNavigate()
  const setSearch = (patch: ListSearch) => navigate({ search: (prev) => ({ ...prev, ...patch }), replace: true })
  const editable = canEdit(useMe().data)

  const { all, groups, loading, error } = useDeviceList()
  const rowActions = useDeviceActions()
  const { rows, total, matching } = clientList(all, search, hostSearchText, matchers)
  const filterFields: FilterField[] = [
    { id: 'user', label: 'User', text: true, placeholder: 'Email or part of it', options: [{ value: NO_USER, label: 'No user' }] },
    { id: 'platform', label: 'Platform', options: [...new Set(['macOS', 'Windows', ...all.map((d) => d.platform_label)])].map((p) => ({ value: p, label: p })) },
    { id: 'group', label: 'Group', options: [...groups.map((g) => ({ value: String(g.id), label: g.name })), { value: NO_GROUP, label: 'No group' }] },
    { id: 'status', label: 'Status', options: [{ value: 'online', label: 'Online' }, { value: 'offline', label: 'Offline' }] },
    { id: 'contact', label: 'Last contact', single: true, options: [...LAST_OPTIONS, ...OVER_OPTIONS] },
  ]

  return (
    <ListPage
      title="Devices"
      exportAs={{ name: 'devices.csv', text: () => devicesCsv(matching) }}
      search={search}
      setSearch={setSearch}
      searchHint="Name, serial or user"
      filterFields={filterFields}
      columns={columns}
      rows={rows}
      total={total}
      loading={loading}
      error={error}
      onRowClick={(d) => navigate({ to: '/devices/$id', params: { id: String(d.id) } })}
      noun="devices"
      emptyHint="Devices show here once they enroll."
      rowActions={rowActions}
      bulkActions={(sel) => [
        ...(editable
          ? [
              { label: 'Change group', icon: Network, onSelect: () => changeGroup(sel.map((d) => d.id)) },
              { label: 'Run script', icon: FileTerminal, onSelect: () => askRunScript({ hostIds: sel.map((d) => d.id) }) },
            ]
          : []),
        { label: 'Refetch', icon: RefreshCw, onSelect: () => refetchDevices(sel.map((d) => d.id)) },
        ...(editable ? [{ label: 'Delete', icon: Trash2, destructive: true, onSelect: () => askDelete(sel) }] : []),
      ]}
    />
  )
}
