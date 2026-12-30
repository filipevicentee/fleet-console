import { getRouteApi } from '@tanstack/react-router'
import { CalendarDays, FileTerminal, Network, PackageCheck, RefreshCw, Trash2 } from 'lucide-react'
import { deleteHosts } from '../api/actions'
import { canEdit, useMe } from '../api/auth'
import { hostSearchText } from '../api/fleet'
import Badge from '../components/Badge'
import type { ColumnDef } from '../components/DataList'
import ListPage from '../components/ListPage'
import SegmentedControl from '../components/SegmentedControl'
import { devicesCsv } from '../exports/devices'
import { refetchDevices, useDeviceActions, useDeviceList, type Device } from '../lists/devices'
import { clientList } from '../utils/clientList'
import { contains, LAST_OPTIONS, matchesTime, OVER_OPTIONS, type FilterField, type Matchers } from '../utils/filters'
import { askRunScript, changeGroup, confirmAction, showOnboardingWindow } from '../utils/feedback'
import { byHandOver, handOverDay, handOverSoon, progress } from '../utils/onboarding'
import type { DevicesSearch } from './devicesSearch'

const route = getRouteApi('/devices/')

const name = { key: 'display_name', label: 'Host Name', width: 'minmax(220px, 2fr)' }
const group = { key: 'group', label: 'Group', width: 'minmax(140px, 1fr)' }
const user = { key: 'used_by', label: 'User', width: 'minmax(220px, 1.6fr)' }
const status: ColumnDef<Device> = {
  key: 'status',
  label: 'Status',
  width: '120px',
  badge: {
    online: { label: 'Online', color: 'green' },
    offline: { label: 'Offline', color: 'gray' },
    new: { label: 'New', color: 'blue' },
    missing: { label: 'Missing', color: 'red' },
  },
}

const columns: ColumnDef<Device>[] = [
  name,
  { key: 'platform_label', label: 'Platform', width: '110px' },
  group,
  user,
  status,
  { key: 'seen_time', label: 'Last Contact', width: 'minmax(150px, 1fr)', format: 'relative' },
]

// Those being set up. Handing one over is one click, on the row itself.
const onboardingColumns = (editable: boolean): ColumnDef<Device>[] => [
  { ...name, width: 'minmax(170px, 1.6fr)' },
  { ...group, width: 'minmax(110px, 1fr)' },
  { ...user, width: 'minmax(180px, 1.6fr)' },
  {
    key: 'due_on', label: 'Hand-over Date', width: '205px',
    render: ({ onboarding: o }) => {
      const soon = o && handOverSoon(o)
      return o?.due_on ? <span className="flex items-center gap-2">{handOverDay(o)}{soon && <Badge color={soon.color}>{soon.label}</Badge>}</span> : <span className="text-text-3">-</span>
    },
  },
  {
    key: 'checklist', label: 'Checklist', width: '96px',
    render: ({ onboarding: o }) => {
      if (!o) return null
      const { ready, open, text } = progress(o)
      return ready ? <Badge color="green">Ready</Badge> : <span title={`Still open: ${open.join(', ')}`}>{text}</span>
    },
  },
  { ...status, width: '104px' },
  ...(editable
    ? [{
        key: 'hand_over', label: '', width: '116px',
        render: (d: Device) => (
          <button
            type="button"
            aria-label={`Hand over ${d.display_name}`}
            onClick={(e) => {
              e.stopPropagation()
              showOnboardingWindow({ kind: 'hand_over', devices: [d] })
            }}
            className="-my-1 flex h-7 cursor-pointer items-center rounded-lg border border-border bg-bg px-3 text-xs text-text-1 transition hover:border-accent hover:text-accent"
          >
            Hand over
          </button>
        ),
      }]
    : []),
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
  const setSearch = (patch: DevicesSearch) => navigate({ search: (prev) => ({ ...prev, ...patch }), replace: true })
  const editable = canEdit(useMe().data)

  const { all, groups, withOnboarding, loading, error } = useDeviceList()
  const rowActions = useDeviceActions()
  const onboarding = search.tab === 'onboarding' && (loading || withOnboarding)
  const inUse = clientList(all.filter((d) => !d.onboarding), search, hostSearchText, matchers)
  const beingSetUp = clientList(all.filter((d) => d.onboarding).sort(byHandOver), search, hostSearchText, matchers)
  const { rows, total, matching } = onboarding ? beingSetUp : inUse
  const tabLabel = (label: string, n: number) => (loading || error ? label : `${label} (${n})`)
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
      exportAs={{ name: onboarding ? 'devices-onboarding.csv' : 'devices.csv', text: () => devicesCsv(matching) }}
      tab={onboarding ? 'onboarding' : 'in_use'}
      toolbar={
        withOnboarding && (
          <div className="w-72">
            <SegmentedControl
              label="Show"
              value={onboarding ? 'onboarding' : 'in_use'}
              onChange={(tab) => setSearch({ tab: tab === 'onboarding' ? tab : undefined, page: undefined })}
              options={[{ value: 'in_use', label: tabLabel('In use', inUse.total) }, { value: 'onboarding', label: tabLabel('Onboarding', beingSetUp.total) }]}
            />
          </div>
        )
      }
      search={search}
      setSearch={setSearch}
      searchHint="Name, serial or user"
      filterFields={filterFields}
      columns={onboarding ? onboardingColumns(editable) : columns}
      rows={rows}
      total={total}
      loading={loading}
      error={error}
      onRowClick={(d) => navigate({ to: '/devices/$id', params: { id: String(d.id) } })}
      noun={onboarding ? 'devices in onboarding' : 'devices'}
      emptyHint={onboarding ? 'A new device shows here once it enrolls, until it is handed over.' : withOnboarding ? 'Devices show here once they are handed over.' : 'Devices show here once they enroll.'}
      rowActions={rowActions}
      bulkActions={(sel) => [
        ...(editable && onboarding
          ? [
              { label: 'Hand over', icon: PackageCheck, onSelect: () => showOnboardingWindow({ kind: 'hand_over', devices: sel }) },
              { label: 'Hand-over date', icon: CalendarDays, onSelect: () => showOnboardingWindow({ kind: 'date', hostIds: sel.map((d) => d.id) }) },
            ]
          : []),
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
