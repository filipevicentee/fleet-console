import { useState } from 'react'
import { ModalPresence } from '../../components/Modal'
import { getRouteApi, Link, useNavigate } from '@tanstack/react-router'
import { ChevronDown, Eraser, FileCode, KeyRound, Lock, Network, Pencil, Power, RefreshCw, RotateCcw, Trash2 } from 'lucide-react'
import { canEdit, isAdmin, useMe } from '../../api/auth'
import {
  isWindows, markerOf, platformLabel, useEraseStatus, useGroupAssignments, useGroups, useHost, useHostScriptActivities, useHostSoftware, useHostUsedBy,
  useLockStatus, useScriptResult, useScriptRuns, type HostDetails, type HostScriptActivity, type HostSoftware, type HostStatus,
} from '../../api/fleet'
import ActionMenu, { type MenuItem } from '../../components/ActionMenu'
import Badge, { type BadgeColor } from '../../components/Badge'
import BackCrumb from '../../components/BackCrumb'
import { Button } from '../../components/Button'
import Card from '../../components/Card'
import DataList, { type ColumnDef } from '../../components/DataList'
import { formatBytes, formatDate, formatDateTime, formatRelative } from '../../utils/format'
import { PAGE_SIZES } from '../../utils/pagination'
import { refetchHosts } from '../../api/actions'
import { runAction } from '../../utils/feedback'
import { resultOf, runStartedBy } from '../scriptRuns'
import DeviceDialog, { type DialogKind } from './DeviceDialogs'
import RecoveryKeyCard from './RecoveryKeyCard'

const route = getRouteApi('/devices/$id/')

const STATUS: Record<HostStatus, { label: string; color: BadgeColor }> = {
  online: { label: 'Online', color: 'green' },
  offline: { label: 'Offline', color: 'gray' },
  new: { label: 'New', color: 'blue' },
  missing: { label: 'Missing', color: 'red' },
}

// Windows' own accounts, left out of Change password as in the fork.
const SYSTEM_ACCOUNTS = new Set(['guest', 'defaultaccount', 'wdagutilityaccount', 'administrator'])

function Details({ host }: { host: HostDetails }) {
  const mdm = host.mdm?.enrollment_status
  const items: [string, string][] = [
    ['Platform', platformLabel(host.platform)],
    ['Operating system', host.os_version],
    ['Model', host.hardware_model],
    ['Serial number', host.hardware_serial],
    ['Processor', host.cpu_brand],
    ['Memory', host.memory ? formatBytes(host.memory) : ''],
    ['Disk space', host.gigs_total_disk_space ? `${Math.round(host.gigs_disk_space_available)} GB free of ${Math.round(host.gigs_total_disk_space)} GB` : ''],
    ['IP address', host.primary_ip],
    ['MDM', mdm ?? 'Off'],
    ['Agent', host.orbit_version ? `fleetd ${host.orbit_version}` : `osquery ${host.osquery_version}`],
    ['Enrolled', host.last_enrolled_at ? formatDate(host.last_enrolled_at) : ''],
    ['Original name', host.computer_name || host.hostname],
  ]
  return (
    <Card title="About">
      <dl className="grid grid-cols-1 gap-x-6 gap-y-3 sm:grid-cols-2 xl:grid-cols-3">
        {items.map(([label, value]) => (
          <div key={label} className="flex min-w-0 flex-col gap-0.5">
            <dt className="text-xs text-text-3">{label}</dt>
            <dd className={`truncate text-sm ${label === 'MDM' && value === 'Off' ? 'text-destructive' : 'text-text-1'}`} title={value}>{value || '-'}</dd>
          </div>
        ))}
      </dl>
    </Card>
  )
}

function Policies({ host }: { host: HostDetails }) {
  const policies = host.policies ?? []
  const failing = policies.filter((p) => p.response === 'fail').length
  return (
    <Card title={failing ? `Policies · ${failing} failing` : 'Policies'} link={{ label: 'All policies', to: '/policies' }}>
      {policies.length === 0 ? (
        <span className="text-sm text-text-3">No policies apply to this device.</span>
      ) : (
        <ul className="-mx-2 flex flex-col">
          {policies.map((p) => (
            <li key={p.id}>
              <Link to="/policies/$id" params={{ id: String(p.id) }} className="flex items-center gap-3 rounded-lg px-2 py-2 text-sm transition hover:bg-hover">
                <span className="min-w-0 flex-1 truncate text-text-1">{p.name}</span>
                {p.response === 'pass' && <Badge color="green">Pass</Badge>}
                {p.response === 'fail' && <Badge color="red">Fail</Badge>}
                {!p.response && <Badge>No answer</Badge>}
              </Link>
            </li>
          ))}
        </ul>
      )}
    </Card>
  )
}

type SoftwareRow = HostSoftware & { version: string; type: string }
const SOURCES: Record<string, string> = { programs: 'Program', apps: 'App', chrome_extensions: 'Browser extension', firefox_addons: 'Browser extension', vscode_extensions: 'VS Code extension', homebrew_packages: 'Homebrew', pkg_packages: 'Package' }
const softwareColumns: ColumnDef<SoftwareRow>[] = [
  { key: 'name', label: 'Name', width: 'minmax(220px, 2fr)', render: (s) => s.display_name || s.name, exportValue: (s) => s.display_name || s.name },
  { key: 'version', label: 'Version', width: 'minmax(120px, 1fr)' },
  { key: 'type', label: 'Type', width: 'minmax(120px, 1fr)' },
]

function SoftwareCard({ hostId }: { hostId: number }) {
  const [page, setPage] = useState(1)
  const [per, setPer] = useState<number>(PAGE_SIZES[0])
  const software = useHostSoftware(hostId, page, per)
  const rows: SoftwareRow[] = (software.data?.software ?? []).map((s) => ({
    ...s,
    version: (s.installed_versions ?? []).map((v) => v.version).join(', '),
    type: SOURCES[s.source] ?? s.source,
  }))
  return (
    <Card title={software.data ? `Software · ${software.data.count}` : 'Software'}>
      <DataList
        rows={rows}
        columns={softwareColumns}
        getId={(s) => s.id}
        loading={software.isPending}
        emptyTitle={software.error ? 'Could not load from Fleet' : 'No software reported'}
        emptyDescription={software.error?.message}
        pagination={{ page, perPage: per, total: software.data?.count ?? 0, onPageChange: setPage, onPerPageChange: (n) => { setPer(n); setPage(1) } }}
      />
    </Card>
  )
}

// Fleet's activity record has no exit code: each row reads its run's result (kept in the cache).
function RunResultCell({ run }: { run: HostScriptActivity }) {
  const result = useScriptResult(run.execution_id)
  if (run.waiting) return <Badge color="yellow">Waiting for the device</Badge>
  if (!result.data) return <span className="text-text-3">{result.error ? '-' : '…'}</span>
  const res = resultOf(result.data)
  return <Badge color={res.color}>{res.label}</Badge>
}

const runColumns: ColumnDef<HostScriptActivity & { started_by: string }>[] = [
  { key: 'created_at', label: 'When', width: '150px', format: 'relative' },
  { key: 'script_name', label: 'Script', width: 'minmax(180px, 1.5fr)' },
  { key: 'started_by', label: 'Started by', width: 'minmax(180px, 1.5fr)' },
  { key: 'result', label: 'Result', width: 'minmax(170px, 1fr)', render: (r) => <RunResultCell run={r} />, exportValue: () => '' },
]

function Runs({ hostId }: { hostId: number }) {
  const navigate = useNavigate()
  const activities = useHostScriptActivities(hostId)
  const ours = useScriptRuns()
  const [page, setPage] = useState(1)
  const [per, setPer] = useState<number>(PAGE_SIZES[0])
  const all = (activities.data ?? []).map((a) => {
    const run = ours.data?.find((r) => r.execution_id === a.execution_id)
    return { ...a, started_by: run ? runStartedBy(run) : a.actor ?? (a.policy_name ? `Policy: ${a.policy_name}` : 'Fleet') }
  })
  const rows = all.slice((page - 1) * per, page * per)
  return (
    <Card title="Script runs" link={{ label: 'All automatic runs', to: '/alerts', search: { tab: 'runs' } }}>
      <DataList
        rows={rows}
        columns={runColumns}
        getId={(r) => r.execution_id}
        loading={activities.isPending}
        onRowClick={(r) => navigate({ to: '/script-runs/$executionId', params: { executionId: r.execution_id }, search: { name: r.script_name } })}
        emptyTitle={activities.error ? 'Could not load from Fleet' : 'No scripts ran on this device'}
        emptyDescription={activities.error?.message}
        pagination={all.length > PAGE_SIZES[0] ? { page, perPage: per, total: all.length, onPageChange: setPage, onPerPageChange: (n) => { setPer(n); setPage(1) } } : undefined}
      />
    </Card>
  )
}

function UsedBy({ hostId, editable, onEdit }: { hostId: number; editable: boolean; onEdit: () => void }) {
  const usedBy = useHostUsedBy(hostId)
  return (
    <Card title="Used by" controls={editable && <Button size="sm" variant="outlined" icon={<Pencil />} onClick={onEdit}>{usedBy.data ? 'Edit' : 'Add'}</Button>}>
      <span className={`truncate text-sm ${usedBy.data ? 'text-text-1' : 'text-text-3'}`}>{usedBy.isPending ? 'Loading…' : (usedBy.data ?? 'No email yet')}</span>
    </Card>
  )
}

export default function DevicePage() {
  const { id: idParam } = route.useParams()
  const navigate = route.useNavigate()
  const id = Number(idParam)
  const { data: me } = useMe()
  const host = useHost(id)
  const windows = !!host.data && isWindows(host.data.platform)
  const lock = useLockStatus(id, windows)
  const erase = useEraseStatus(id, windows)
  const usedBy = useHostUsedBy(id)
  const groups = useGroups()
  const assignments = useGroupAssignments()
  const [dialog, setDialog] = useState<DialogKind | null>(null)

  if (host.isPending) return <div className="p-6 text-sm text-text-3">Loading…</div>
  if (host.error || !host.data) {
    return (
      <div className="flex flex-col gap-2.5 p-6">
        <BackCrumb parent={{ label: 'Devices', to: '/devices' }} title="Not found" />
        <h1 className="text-xl text-text-1">{host.error && 'status' in host.error && host.error.status === 404 ? 'No such device' : 'Could not load this device'}</h1>
        {host.error && <p className="text-sm text-text-3">{host.error.message}</p>}
      </div>
    )
  }

  const device = host.data
  const editable = canEdit(me)
  const groupId = assignments.data?.host_groups[String(id)] ?? null
  const groupName = groupId ? groups.data?.find((g) => g.id === groupId)?.name : null
  const marker = markerOf(lock.data?.latest, erase.data?.latest)
  const l = lock.data?.latest
  const lockLive = !!l && ['pending', 'locked', 'unclear'].includes(l.status) && !l.unlocked_at
  const open = (kind: DialogKind) => () => setDialog(kind)
  const actions: MenuItem[] = [
    { label: 'Change group', icon: Network, onSelect: open('group') },
    { label: 'Run script', icon: FileCode, onSelect: open('script') },
    { label: 'Restart', icon: RotateCcw, onSelect: open('restart') },
    { label: 'Shut down', icon: Power, onSelect: open('shutdown') },
    ...(windows
      ? [
          { label: 'Change password', icon: KeyRound, onSelect: open('password') },
          ...(isAdmin(me)
            ? [
                { label: 'Lock device', icon: Lock, destructive: true, onSelect: open('lock'), disabled: !lock.data?.can_lock },
                { label: 'Erase device', icon: Eraser, destructive: true, onSelect: open('erase') },
              ]
            : []),
        ]
      : []),
    { label: 'Delete device', icon: Trash2, destructive: true, onSelect: open('delete') },
  ]
  const status = STATUS[device.status] ?? STATUS.offline
  const dialogDevice = {
    id,
    // Lock and erase are confirmed with the name the server holds for the device.
    confirm_name: lock.data?.name || erase.data?.name || device.display_name,
    display_name: device.display_name,
    original_name: device.computer_name || device.hostname,
    serial: device.hardware_serial,
    platform: device.platform,
    used_by: usedBy.data ?? null,
    group_id: groupId,
    accounts: (device.users ?? []).map((u) => u.username).filter((u) => !SYSTEM_ACCOUNTS.has(u.toLowerCase())),
  }

  return (
    <div className="flex flex-col gap-4 p-6">
      <BackCrumb parent={{ label: 'Devices', to: '/devices' }} title={device.display_name} />
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div className="flex min-w-0 flex-col gap-1.5">
          <div className="flex flex-wrap items-center gap-2">
            <h1 className="truncate text-xl text-text-1">{device.display_name}</h1>
            {editable && (
              <button type="button" aria-label="Edit display name" onClick={open('name')} className="flex size-7 cursor-pointer items-center justify-center rounded-md text-text-3 transition hover:bg-hover hover:text-text-1">
                <Pencil className="size-4" strokeWidth={1.5} />
              </button>
            )}
            <Badge color={status.color}>{status.label}</Badge>
            {marker &&
              (marker.action && isAdmin(me) ? (
                <button type="button" title={marker.action === 'dismiss_erase' ? 'Click to dismiss' : 'Click to withdraw'} onClick={open(marker.action)} className="cursor-pointer">
                  <Badge color={marker.color}>{marker.label}</Badge>
                </button>
              ) : (
                <Badge color={marker.color}>{marker.label}</Badge>
              ))}
          </div>
          <div className="text-sm text-text-3">
            {groupName ?? 'No group'} · last seen <span title={formatDateTime(device.seen_time)}>{formatRelative(device.seen_time)}</span>
          </div>
        </div>
        {editable && (
          <div className="flex gap-2">
            <Button variant="outlined" size="sm" icon={<Pencil />} onClick={() => navigate({ to: '/devices/$id/edit', params: { id: idParam } })}>
              Edit
            </Button>
            <Button variant="outlined" size="sm" icon={<RefreshCw />} onClick={() => runAction(() => refetchHosts([id]), 'Refetch asked for: the details update when the device next reports.')}>
              Refetch
            </Button>
            <ActionMenu items={actions} label="Actions" className="flex h-8 cursor-pointer items-center gap-2 rounded-lg bg-accent px-3 text-sm text-white transition hover:bg-accent-hover">
              Actions
              <ChevronDown className="size-4" strokeWidth={1.5} />
            </ActionMenu>
          </div>
        )}
      </div>

      <div className="grid gap-4 lg:grid-cols-12">
        <div className="flex min-w-0 flex-col gap-4 lg:col-span-8">
          <Details host={device} />
          <Policies host={device} />
          <SoftwareCard hostId={id} />
          <Runs hostId={id} />
        </div>
        <div className="flex min-w-0 flex-col gap-4 lg:col-span-4">
          <UsedBy hostId={id} editable={editable} onEdit={open('used_by')} />
          {windows && <RecoveryKeyCard hostId={id} canReveal={editable} onReplace={open('replace_key')} locked={lockLive} />}
        </div>
      </div>

      <ModalPresence>
      {dialog && (
        <DeviceDialog
          key={dialog}
          kind={dialog}
          device={dialogDevice}
          onClose={() => setDialog(null)}
          onDone={(kind) => (kind === 'delete' ? navigate({ to: '/devices' }) : setDialog(null))}
        />
      )}
      </ModalPresence>
    </div>
  )
}
