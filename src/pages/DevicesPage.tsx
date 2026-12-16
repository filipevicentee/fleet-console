import { getRouteApi } from '@tanstack/react-router'
import { ExternalLink, Network, RefreshCw } from 'lucide-react'
import type { ColumnDef } from '../components/DataList'
import ListPage from '../components/ListPage'
import type { ListSearch } from '../utils/listSearch'
import { sampleDevices, type DeviceRow } from './device/sampleDevices'
import { todo } from './placeholder'

const route = getRouteApi('/devices/')

type Device = DeviceRow

const columns: ColumnDef<Device>[] = [
  { key: 'display_name', label: 'Host Name', width: 'minmax(220px, 2fr)' },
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

export default function DevicesPage() {
  const search = route.useSearch()
  const navigate = route.useNavigate()
  const setSearch = (patch: ListSearch) => navigate({ search: (prev) => ({ ...prev, ...patch }), replace: true })

  // TODO: load from Fleet's hosts API (page, perPage and q go to the request).
  const q = search.q?.toLowerCase()
  const rows = sampleDevices.filter((d) => !q || [d.display_name, d.used_by, d.group].some((t) => t?.toLowerCase().includes(q)))
  const openDevice = (d: Device) => navigate({ to: '/devices/$id', params: { id: String(d.id) } })

  return (
    <ListPage
      title="Devices"
      exportName="devices.csv"
      search={search}
      setSearch={setSearch}
      columns={columns}
      rows={rows}
      total={rows.length}
      onRowClick={openDevice}
      noun="devices"
      emptyHint="Devices show here once they enroll."
      rowActions={(d) => [
        { label: 'Open', icon: ExternalLink, onSelect: () => openDevice(d) },
        { label: 'Change group', icon: Network, onSelect: todo },
        { label: 'Refetch', icon: RefreshCw, onSelect: todo },
      ]}
      bulkActions={() => [
        { label: 'Change group', icon: Network, onSelect: todo },
        { label: 'Refetch', icon: RefreshCw, onSelect: todo },
      ]}
    />
  )
}
