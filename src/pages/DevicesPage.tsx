import { useState } from 'react'
import { ModalPresence } from '../components/Modal'
import { getRouteApi } from '@tanstack/react-router'
import { ExternalLink, Network, Pencil, RefreshCw } from 'lucide-react'
import { canEdit, useMe } from '../api/auth'
import { platformLabel, useGroupAssignments, useGroups, useHosts, usedBy, type Host } from '../api/fleet'
import type { ColumnDef } from '../components/DataList'
import ListPage from '../components/ListPage'
import type { ListSearch } from '../utils/listSearch'
import { refetchHosts } from '../api/actions'
import { runAction } from '../utils/feedback'
import GroupPickerDialog from './device/GroupPickerDialog'

const route = getRouteApi('/devices/')

type Device = Host & { group: string | null; used_by: string | null; platform_label: string }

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

export default function DevicesPage() {
  const search = route.useSearch()
  const navigate = route.useNavigate()
  const setSearch = (patch: ListSearch) => navigate({ search: (prev) => ({ ...prev, ...patch }), replace: true })
  const editable = canEdit(useMe().data)

  const hosts = useHosts(search)
  const [moving, setMoving] = useState<number[] | null>(null)
  const refetch = (ids: number[]) => runAction(() => refetchHosts(ids), ids.length === 1 ? 'Refetch asked for.' : `Refetch asked for on ${ids.length} devices.`)
  const groups = useGroups()
  const assignments = useGroupAssignments()
  const groupName = (hostId: number) => {
    const id = assignments.data?.host_groups[String(hostId)]
    return id ? (groups.data?.find((g) => g.id === id)?.name ?? null) : null
  }
  const rows: Device[] = (hosts.data?.hosts ?? []).map((h) => ({ ...h, group: groupName(h.id), used_by: usedBy(h.device_mapping), platform_label: platformLabel(h.platform) }))
  const openDevice = (d: Device) => navigate({ to: '/devices/$id', params: { id: String(d.id) } })

  return (
    <>
    <ListPage
      title="Devices"
      exportName="devices.csv"
      search={search}
      setSearch={setSearch}
      columns={columns}
      rows={rows}
      total={hosts.data?.count ?? 0}
      loading={hosts.isPending}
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
