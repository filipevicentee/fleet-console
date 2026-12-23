import { useState } from 'react'
import { ModalPresence } from '../components/Modal'
import { getRouteApi } from '@tanstack/react-router'
import { ExternalLink, Network, Pencil, RefreshCw } from 'lucide-react'
import { canEdit, useMe } from '../api/auth'
import { hostSearchText, platformLabel, useAllHosts, useGroupAssignments, useGroups, usedBy, type Host } from '../api/fleet'
import type { ColumnDef } from '../components/DataList'
import ListPage from '../components/ListPage'
import { clientList } from '../utils/clientList'
import { contains, LAST_OPTIONS, matchesTime, OVER_OPTIONS, type FilterField, type Matchers } from '../utils/filters'
import type { ListSearch } from '../utils/listSearch'
import { refetchHosts } from '../api/actions'
import { runAction } from '../utils/feedback'
import GroupPickerDialog from './device/GroupPickerDialog'

const route = getRouteApi('/devices/')

type Device = Host & { group_id: number | null; group: string | null; used_by: string | null; platform_label: string }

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

  const hosts = useAllHosts()
  const [moving, setMoving] = useState<number[] | null>(null)
  const refetch = (ids: number[]) => runAction(() => refetchHosts(ids), ids.length === 1 ? 'Refetch asked for.' : `Refetch asked for on ${ids.length} devices.`)
  const groups = useGroups()
  const assignments = useGroupAssignments()
  const all: Device[] = (hosts.data ?? [])
    .map((h) => {
      const group_id = assignments.data?.host_groups[String(h.id)] || null
      return { ...h, group_id, group: groups.data?.find((g) => g.id === group_id)?.name ?? null, used_by: usedBy(h.device_mapping), platform_label: platformLabel(h.platform) }
    })
    .sort((a, b) => a.display_name.localeCompare(b.display_name, undefined, { numeric: true }))
  const { rows, total, matching } = clientList(all, search, hostSearchText, matchers)
  const filterFields: FilterField[] = [
    { id: 'user', label: 'User', text: true, placeholder: 'Email or part of it', options: [{ value: NO_USER, label: 'No user' }] },
    { id: 'platform', label: 'Platform', options: [...new Set(['macOS', 'Windows', ...all.map((d) => d.platform_label)])].map((p) => ({ value: p, label: p })) },
    { id: 'group', label: 'Group', options: [...(groups.data ?? []).map((g) => ({ value: String(g.id), label: g.name })), { value: NO_GROUP, label: 'No group' }] },
    { id: 'status', label: 'Status', options: [{ value: 'online', label: 'Online' }, { value: 'offline', label: 'Offline' }] },
    { id: 'contact', label: 'Last contact', single: true, options: [...LAST_OPTIONS, ...OVER_OPTIONS] },
  ]
  const openDevice = (d: Device) => navigate({ to: '/devices/$id', params: { id: String(d.id) } })

  return (
    <>
    <ListPage
      title="Devices"
      exportAs={{ name: 'devices.csv', rows: matching }}
      search={search}
      setSearch={setSearch}
      searchHint="Name, serial or user"
      filterFields={filterFields}
      columns={columns}
      rows={rows}
      total={total}
      loading={hosts.isPending || assignments.isPending}
      error={hosts.error}
      onRowClick={openDevice}
      noun="devices"
      emptyHint="Devices show here once they enroll."
      rowActions={(d) => [
        { label: 'Open', icon: ExternalLink, onSelect: () => openDevice(d) },
        ...(editable
          ? [
              { label: 'Edit', icon: Pencil, onSelect: () => navigate({ to: '/devices/$id/edit', params: { id: String(d.id) } }) },
              { label: 'Change group', icon: Network, onSelect: () => setMoving([d.id]) },
            ]
          : []),
        // Fleet lets observers ask for fresh details too.
        { label: 'Refetch', icon: RefreshCw, onSelect: () => refetch([d.id]) },
      ]}
      bulkActions={(sel) => [
        ...(editable ? [{ label: 'Change group', icon: Network, onSelect: () => setMoving(sel.map((d) => d.id)) }] : []),
        { label: 'Refetch', icon: RefreshCw, onSelect: () => refetch(sel.map((d) => d.id)) },
      ]}
    />
    <ModalPresence>{moving && <GroupPickerDialog hostIds={moving} onClose={() => setMoving(null)} />}</ModalPresence>
    </>
  )
}
