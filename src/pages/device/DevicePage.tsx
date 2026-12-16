import { useState } from 'react'
import { getRouteApi } from '@tanstack/react-router'
import {
  ChevronDown, Eraser, FileCode, KeyRound, Lock, Network, Pencil, Power, RefreshCw, RotateCcw, Trash2,
} from 'lucide-react'
import ActionMenu, { type MenuItem } from '../../components/ActionMenu'
import Badge, { type BadgeColor } from '../../components/Badge'
import BackCrumb from '../../components/BackCrumb'
import { Button } from '../../components/Button'
import Card from '../../components/Card'
import DataList, { type ColumnDef } from '../../components/DataList'
import { formatDate, formatDateTime, formatRelative } from '../../utils/format'
import { PAGE_SIZES } from '../../utils/pagination'
import { todo } from '../placeholder'
import DeviceDialog, { type DialogKind } from './DeviceDialogs'
import RecoveryKeyCard from './RecoveryKeyCard'
import { sampleDevice, type DeviceDetails, type DeviceStatus, type Run, type Software } from './sampleDevices'

const route = getRouteApi('/devices/$id')

const STATUS: Record<DeviceStatus, { label: string; color: BadgeColor }> = {
  online: { label: 'Online', color: 'green' },
  offline: { label: 'Offline', color: 'gray' },
  new: { label: 'New', color: 'blue' },
  missing: { label: 'Missing', color: 'red' },
}

// A lock or erase under way, shown next to the name. Pending ones can be withdrawn.
type Marker = { label: string; color: BadgeColor; withdrawable: boolean }

function Details({ device }: { device: DeviceDetails }) {
  const items: [string, string][] = [
    ['Platform', device.platform === 'darwin' ? 'macOS' : 'Windows'],
    ['Operating system', device.os],
    ['Model', device.model],
    ['Serial number', device.serial],
    ['Processor', device.processor],
    ['Memory', `${device.memory_gb} GB`],
    ['Disk space', `${device.disk_free_gb} GB free of ${device.disk_total_gb} GB`],
    ['IP address', device.ip],
    ['MDM', device.mdm === 'on' ? 'On' : 'Off'],
    ['Agent', device.agent],
    ['Enrolled', formatDate(device.enrolled_at)],
    ['Original name', device.original_name],
  ]
  return (
    <Card title="About">
      <dl className="grid grid-cols-1 gap-x-6 gap-y-3 sm:grid-cols-2 xl:grid-cols-3">
        {items.map(([label, value]) => (
          <div key={label} className="flex min-w-0 flex-col gap-0.5">
            <dt className="text-xs text-text-3">{label}</dt>
            <dd className={`truncate text-sm ${label === 'MDM' && value === 'Off' ? 'text-destructive' : 'text-text-1'}`} title={value}>{value}</dd>
          </div>
        ))}
      </dl>
    </Card>
  )
}

function Policies({ device }: { device: DeviceDetails }) {
  const failing = device.policies.filter((p) => p.result === 'fail').length
  return (
    <Card title={failing ? `Policies · ${failing} failing` : 'Policies'} link={{ label: 'All policies', to: '/policies' }}>
      <ul className="-mx-2 flex flex-col">
        {device.policies.map((p) => (
          <li key={p.id} className="flex items-center gap-3 rounded-lg px-2 py-2 text-sm transition hover:bg-hover">
            <span className="min-w-0 flex-1 truncate text-text-1">{p.name}</span>
            {p.builtin && <Badge>Built-in</Badge>}
            {p.result === 'pass' && <Badge color="green">Pass</Badge>}
            {p.result === 'fail' && <Badge color="red">Fail</Badge>}
            {p.result === null && <Badge>No answer</Badge>}
          </li>
        ))}
      </ul>
    </Card>
  )
}

const softwareColumns: ColumnDef<Software>[] = [
  { key: 'name', label: 'Name', width: 'minmax(220px, 2fr)' },
  { key: 'version', label: 'Version', width: 'minmax(120px, 1fr)' },
  { key: 'source', label: 'Type', width: 'minmax(120px, 1fr)' },
]

function SoftwareCard({ device }: { device: DeviceDetails }) {
  const [page, setPage] = useState(1)
  const [per, setPer] = useState<number>(PAGE_SIZES[0])
  return (
    <Card title={`Software · ${device.software.length}`}>
      <DataList
        rows={device.software.slice((page - 1) * per, page * per)}
        columns={softwareColumns}
        getId={(s) => s.name}
        emptyTitle="No software reported"
        pagination={{ page, perPage: per, total: device.software.length, onPageChange: setPage, onPerPageChange: (n) => { setPer(n); setPage(1) } }}
      />
    </Card>
  )
}

const runColumns: ColumnDef<Run>[] = [
  { key: 'queued_at', label: 'When', width: '150px', format: 'relative' },
  { key: 'script', label: 'Script', width: 'minmax(180px, 1.5fr)' },
  { key: 'started_by', label: 'Started by', width: 'minmax(200px, 1.5fr)' },
  { key: 'result', label: 'Result', width: 'minmax(140px, 1fr)', render: (r) => <span className={r.failed ? 'text-destructive' : ''}>{r.result}</span> },
]

function Runs({ device }: { device: DeviceDetails }) {
  return (
    <Card title="Script runs" link={{ label: 'All runs', to: '/alerts', search: { tab: 'runs' } }}>
      <DataList rows={device.runs} columns={runColumns} getId={(r) => r.id} emptyTitle="No scripts ran on this device" />
    </Card>
  )
}

function UsedBy({ device, onEdit }: { device: DeviceDetails; onEdit: () => void }) {
  return (
    <Card title="Used by" controls={<Button size="sm" variant="outlined" icon={<Pencil />} onClick={onEdit}>{device.used_by ? 'Edit' : 'Add'}</Button>}>
      <span className={`truncate text-sm ${device.used_by ? 'text-text-1' : 'text-text-3'}`}>{device.used_by ?? 'No email yet'}</span>
    </Card>
  )
}

export default function DevicePage() {
  const { id } = route.useParams()
  // TODO: GET /api/latest/fleet/hosts/{id} plus our display name, group, key and lock/erase state.
  const device = sampleDevice(Number(id))
  const [dialog, setDialog] = useState<DialogKind | null>(null)
  const [marker, setMarker] = useState<Marker | null>(null)

  if (!device) {
    return (
      <div className="flex flex-col gap-2.5 p-6">
        <BackCrumb parent={{ label: 'Devices', to: '/devices' }} title="Not found" />
        <h1 className="text-xl text-text-1">No such device</h1>
      </div>
    )
  }

  const windows = device.platform === 'windows'
  const open = (kind: DialogKind) => () => setDialog(kind)
  const actions: MenuItem[] = [
    { label: 'Change group', icon: Network, onSelect: open('group') },
    { label: 'Run script', icon: FileCode, onSelect: open('script') },
    { label: 'Restart', icon: RotateCcw, onSelect: open('restart') },
    { label: 'Shut down', icon: Power, onSelect: open('shutdown') },
    ...(windows
      ? [
          { label: 'Change password', icon: KeyRound, onSelect: open('password') },
          { label: 'Lock device', icon: Lock, destructive: true, onSelect: open('lock'), disabled: !device.recovery_key },
          { label: 'Erase device', icon: Eraser, destructive: true, onSelect: open('erase') },
        ]
      : []),
    { label: 'Delete device', icon: Trash2, destructive: true, onSelect: open('delete') },
  ]

  // TODO: each dialog calls its endpoint; until then the page only shows what would follow.
  const onDone = (kind: DialogKind) => {
    if (kind === 'lock') setMarker({ label: 'Lock pending', color: 'yellow', withdrawable: true })
    if (kind === 'erase') setMarker({ label: 'Erase pending', color: 'red', withdrawable: true })
    if (kind === 'withdraw') setMarker(null)
    setDialog(null)
  }

  const status = STATUS[device.status]

  return (
    <div className="flex flex-col gap-4 p-6">
      <BackCrumb parent={{ label: 'Devices', to: '/devices' }} title={device.display_name} />
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div className="flex min-w-0 flex-col gap-1.5">
          <div className="flex flex-wrap items-center gap-2">
            <h1 className="truncate text-xl text-text-1">{device.display_name}</h1>
            <button type="button" aria-label="Edit display name" onClick={open('name')} className="flex size-7 cursor-pointer items-center justify-center rounded-md text-text-3 transition hover:bg-hover hover:text-text-1">
              <Pencil className="size-4" strokeWidth={1.5} />
            </button>
            <Badge color={status.color}>{status.label}</Badge>
            {marker &&
              (marker.withdrawable ? (
                <button type="button" title="Click to withdraw" onClick={open('withdraw')} className="cursor-pointer">
                  <Badge color={marker.color}>{marker.label}</Badge>
                </button>
              ) : (
                <Badge color={marker.color}>{marker.label}</Badge>
              ))}
          </div>
          <div className="text-sm text-text-3">
            {device.group ?? 'No group'} · last seen <span title={formatDateTime(device.seen_time)}>{formatRelative(device.seen_time)}</span>
          </div>
        </div>
        <div className="flex gap-2">
          <Button variant="outlined" size="sm" icon={<RefreshCw />} onClick={todo}>
            Refetch
          </Button>
          <ActionMenu items={actions} label="Actions" className="flex h-8 cursor-pointer items-center gap-2 rounded-lg bg-accent px-3 text-sm text-white transition hover:bg-accent-hover">
            Actions
            <ChevronDown className="size-4" strokeWidth={1.5} />
          </ActionMenu>
        </div>
      </div>

      <div className="grid gap-4 lg:grid-cols-12">
        <div className="flex min-w-0 flex-col gap-4 lg:col-span-8">
          <Details device={device} />
          <Policies device={device} />
          <SoftwareCard device={device} />
          <Runs device={device} />
        </div>
        <div className="flex min-w-0 flex-col gap-4 lg:col-span-4">
          <UsedBy device={device} onEdit={open('used_by')} />
          {windows && <RecoveryKeyCard device={device} onReplace={open('replace_key')} />}
        </div>
      </div>

      {dialog && <DeviceDialog key={dialog} kind={dialog} device={device} onClose={() => setDialog(null)} onDone={onDone} />}
    </div>
  )
}
