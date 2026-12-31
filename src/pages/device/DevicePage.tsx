import { useEffect, useRef, useState } from 'react'
import { ModalPresence } from '../../components/Modal'
import { getRouteApi, Link, useNavigate } from '@tanstack/react-router'
import { Ban, ChevronDown, Download, Eraser, ExternalLink, FileCode, KeyRound, Lock, MonitorUp, Network, Pencil, Power, RotateCcw, Trash2 } from 'lucide-react'
import { canEdit, isAdmin, useMe } from '../../api/auth'
import {
  isWindows, markerOf, platformLabel, useEraseStatus, useGroupAssignments, useGroups, useHost, useHostApps, useHostScriptActivities, useHostSoftware, useHostUsedBy, currentVersionText, useOnboarding,
  useLockStatus, useScriptResult, useScriptRuns, type HostApp, type HostDetails, type HostScriptActivity, type HostSoftware, type HostStatus,
} from '../../api/fleet'
import ActionMenu, { type MenuItem } from '../../components/ActionMenu'
import Badge, { type BadgeColor } from '../../components/Badge'
import BackCrumb from '../../components/BackCrumb'
import { DetailState } from '../../components/Detail'
import { Button } from '../../components/Button'
import Card from '../../components/Card'
import SegmentedControl from '../../components/SegmentedControl'
import DataList, { type ColumnDef } from '../../components/DataList'
import { adminsUnknown, isAdminGroup, localAccounts } from '../../utils/accounts'
import { formatBytes, formatDate, formatDateTime, formatRelative } from '../../utils/format'
import { PAGE_SIZES } from '../../utils/pagination'
import { softwareSource } from '../../utils/software'
import PageLoading from '../../components/PageLoading'
import RefetchButton from './RefetchButton'
import { askCancelRun, canCancelWaiting, deviceRuns, resultOf, type DeviceRun } from '../scriptRuns'
import DeviceDialog, { type DialogKind } from './DeviceDialogs'
import OnboardingCard from './OnboardingCard'
import RecoveryKeyCard from './RecoveryKeyCard'
import AgentProtectionCard from './AgentProtectionCard'
import { installApp } from '../../api/actions'
import { refresh } from '../../api/queryClient'
import { askRunScript, confirmAction } from '../../utils/feedback'

const route = getRouteApi('/devices/$id/')

const STATUS: Record<HostStatus, { label: string; color: BadgeColor }> = {
  online: { label: 'Online', color: 'green' },
  offline: { label: 'Offline', color: 'gray' },
  new: { label: 'New', color: 'blue' },
  missing: { label: 'Missing', color: 'red' },
}

// Fleet's own judgement of each battery ("Normal" or "Service recommended"), with its charge cycles when reported.
const batteryText = (host: HostDetails) =>
  (host.batteries ?? []).map((b) => [b.health, b.cycle_count > 0 && `${b.cycle_count} charge cycles`].filter(Boolean).join(', ')).join(' / ')
// Fleet writes "never" as the year 1.
const knownTime = (at?: string | null) => (at && new Date(at).getFullYear() > 1970 ? at : '')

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
    ['Battery', batteryText(host)],
    ['Last restart', knownTime(host.last_restarted_at) && formatDateTime(host.last_restarted_at)],
    ['IP address', host.primary_ip],
    ['Public IP address', host.public_ip],
    ['MAC address', host.primary_mac],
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
            <dd className={`truncate text-sm ${(label === 'MDM' && value === 'Off') || (label === 'Battery' && value.includes('Service')) ? 'text-destructive' : 'text-text-1'}`} title={value}>{value || '-'}</dd>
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

function AppStatus({ app: a }: { app: HostApp }) {
  if (a.installing) return <Badge color="blue">Installing</Badge>
  if (!a.installed) return <Badge>Not reported</Badge>
  if (a.behind) return <Badge color="yellow">Update available</Badge>
  return a.version_state === 'verified' ? <Badge color="green">Current</Badge> : <Badge>Installed</Badge>
}

const appColumns: ColumnDef<HostApp>[] = [
  {
    key: 'name', label: 'App', width: 'minmax(200px, 2fr)',
    render: (a) => (
      <span className="flex min-w-0 items-center gap-2">
        <span className="truncate">{a.name}</span>
        {a.required && a.offered && <Badge color="blue">Required</Badge>}
      </span>
    ),
  },
  {
    key: 'installed_version', label: 'Installed Version', width: 'minmax(140px, 1fr)',
    render: (a) => (a.installed ? a.installed_version || 'No version reported' : <span className="text-text-3">-</span>),
  },
  {
    key: 'current_version', label: 'Current Version', width: 'minmax(140px, 1fr)',
    render: (a) => (a.version_state === 'verified' ? a.current_version : <span className="text-text-3">{currentVersionText(a)}</span>),
  },
  { key: 'status', label: 'Status', width: 'minmax(150px, 1fr)', render: (a) => <AppStatus app={a} /> },
]

// The catalog's apps on this device: the version it has (Fleet's software inventory, about hourly)
// against the current one. Behind is a warning; Update installs the current version.
function Apps({ hostId, hostName, editable }: { hostId: number; hostName: string; editable: boolean }) {
  const navigate = useNavigate()
  const apps = useHostApps(hostId)
  // Installed and required ones: what else the device could install is on its own App catalog page.
  const list = (apps.data ?? []).filter((a) => a.installed || a.installing || (a.required && a.offered))
  const behind = list.filter((a) => a.behind).length
  if (apps.isPending || apps.error || list.length === 0) return null
  const open = (a: HostApp) => navigate({ to: '/app-catalog/$id', params: { id: String(a.id) } })
  const askUpdate = (a: HostApp) =>
    confirmAction({
      title: `Update ${a.name} on ${hostName}?`,
      description: `Fleet installs the current version (${a.current_version}) over ${a.installed_version}, when the device is online.`,
      confirmLabel: 'Update',
      run: () => installApp(a.id, hostId),
      done: 'Update asked for.',
    })
  return (
    <Card title={behind ? `Catalog apps · ${behind} behind` : 'Catalog apps'} link={editable ? { label: 'App catalog', to: '/app-catalog' } : undefined}>
      <DataList
        rows={list}
        columns={appColumns}
        getId={(a) => a.id}
        // The App Catalog is not for observers.
        onRowClick={editable ? open : undefined}
        rowActions={editable ? (a) => [
          { label: 'Open', icon: ExternalLink, onSelect: () => open(a) },
          ...(a.behind && !a.installing ? [{ label: 'Update', icon: Download, onSelect: () => askUpdate(a) }] : []),
        ] : undefined}
      />
    </Card>
  )
}

type SoftwareRow = HostSoftware & { version: string; type: string }
const softwareColumns: ColumnDef<SoftwareRow>[] = [
  { key: 'name', label: 'Name', width: 'minmax(220px, 2fr)', render: (s) => s.display_name || s.name },
  { key: 'version', label: 'Version', width: 'minmax(120px, 1fr)' },
  { key: 'type', label: 'Type', width: 'minmax(120px, 1fr)' },
]

function SoftwareCard({ hostId }: { hostId: number }) {
  const [page, setPage] = useState(1)
  const [per, setPer] = useState<number>(PAGE_SIZES[0])
  const software = useHostSoftware(hostId, page, per)
  const navigate = useNavigate()
  const rows: SoftwareRow[] = (software.data?.software ?? []).map((s) => ({
    ...s,
    version: (s.installed_versions ?? []).map((v) => v.version).join(', '),
    type: softwareSource(s.source),
  }))
  return (
    <Card title={software.data ? `Software · ${software.data.count}` : 'Software'}>
      <DataList
        rows={rows}
        columns={softwareColumns}
        getId={(s) => s.id}
        onRowClick={(s) => navigate({ to: '/software/titles/$id', params: { id: String(s.id) } })}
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
  const result = useScriptResult(run.execution_id, !run.waiting && !run.canceled)
  if (run.waiting) return <Badge color="yellow">Waiting for the device</Badge>
  if (run.canceled) return <Badge>Canceled</Badge>
  if (!result.data) return <span className="text-text-3">{result.error ? '-' : '…'}</span>
  const res = resultOf(result.data)
  return <Badge color={res.color}>{res.label}</Badge>
}

const runColumns: ColumnDef<DeviceRun>[] = [
  { key: 'created_at', label: 'When', width: '130px', format: 'relative' },
  { key: 'script_name', label: 'Script', width: 'minmax(170px, 1.5fr)' },
  { key: 'started_by', label: 'Started by', width: 'minmax(160px, 1.5fr)' },
  { key: 'result', label: 'Result', width: 'minmax(190px, 1fr)', render: (r) => <RunResultCell run={r} /> },
]

function Runs({ hostId, hostName, editable }: { hostId: number; hostName: string; editable: boolean }) {
  const navigate = useNavigate()
  const activities = useHostScriptActivities(hostId)
  const ours = useScriptRuns()
  const [page, setPage] = useState(1)
  const [per, setPer] = useState<number>(PAGE_SIZES[0])
  const all = deviceRuns(activities.data ?? [], ours.data ?? [], hostId, ours.dataUpdatedAt)
  // A script that is through may have changed what the page shows: the server asks the device to report again.
  const waiting = activities.data?.filter((a) => a.waiting).length
  const before = useRef(waiting)
  useEffect(() => {
    if (waiting !== undefined && waiting < (before.current ?? 0)) void refresh(['host', hostId], ['hosts', 'onboarding'])
    before.current = waiting
  }, [waiting, hostId])
  const rows = all.slice((page - 1) * per, page * per)
  const open = (r: DeviceRun) => navigate({ to: '/script-runs/$executionId', params: { executionId: r.execution_id }, search: { name: r.script_name } })
  return (
    <Card title="Script runs" link={{ label: 'All automatic runs', to: '/alerts', search: { tab: 'runs' } }}>
      <DataList
        rows={rows}
        columns={runColumns}
        getId={(r) => r.id}
        loading={activities.isPending}
        onRowClick={open}
        canOpen={(r) => !r.canceled}
        rowActions={(r) => [
          { label: 'Open', icon: ExternalLink, disabled: r.canceled, onSelect: () => open(r) },
          ...(editable && r.waiting && canCancelWaiting(r.ours)
            ? [{ label: 'Cancel run', icon: Ban, destructive: true, onSelect: () => askCancelRun({ hostId, hostName, executionId: r.execution_id, name: r.script_name, ours: r.ours }) }]
            : []),
        ]}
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

// The people's accounts on the device itself.
function Accounts({ host }: { host: HostDetails }) {
  const accounts = localAccounts(host).sort((a, b) => a.username.localeCompare(b.username))
  const unknown = adminsUnknown(host)
  return (
    <Card title={accounts.length ? `Local accounts · ${accounts.length}` : 'Local accounts'}>
      {accounts.length === 0 ? (
        <span className="text-sm text-text-3">The device has not reported any.</span>
      ) : (
        <ul className="flex flex-col gap-3">
          {accounts.map((a) => (
            <li key={`${a.uid}-${a.username}`} className="flex items-center justify-between gap-3 text-sm">
              <span className="min-w-0 truncate text-text-1" title={a.username}>{a.username}</span>
              {isAdminGroup(a.groupname) ? <Badge color="yellow">Administrator</Badge> : !unknown && <span className="shrink-0 text-text-3">{isWindows(host.platform) ? a.groupname : 'Standard'}</span>}
            </li>
          ))}
        </ul>
      )}
      {unknown && accounts.length > 0 && <span className="text-sm text-text-3">This Mac has not told Fleet yet which of them are administrators.</span>}
    </Card>
  )
}

export default function DevicePage() {
  const { id: idParam } = route.useParams()
  const navigate = route.useNavigate()
  const { tab = 'details' } = route.useSearch()
  const id = Number(idParam)
  const { data: me } = useMe()
  const host = useHost(id)
  const windows = !!host.data && isWindows(host.data.platform)
  const lock = useLockStatus(id, windows)
  const erase = useEraseStatus(id, windows)
  const usedBy = useHostUsedBy(id)
  const groups = useGroups()
  const assignments = useGroupAssignments()
  const onboarding = useOnboarding().data?.find((d) => d.host_id === id)
  const [dialog, setDialog] = useState<DialogKind | null>(null)

  if (host.isPending) return <PageLoading />
  if (host.error || !host.data) {
    return <DetailState crumb={{ label: 'Devices', to: '/devices' }} query={host} noun="device" />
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
    { label: 'Run script', icon: FileCode, onSelect: () => askRunScript({ hostIds: [id] }) },
    ...(windows && isAdmin(me) ? [{ label: 'Remote assist', icon: MonitorUp, onSelect: () => navigate({ to: '/devices/$id/assist', params: { id: idParam } }) }] : []),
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
    accounts: localAccounts(device).map((u) => u.username),
  }

  return (
    <div className="flex flex-col gap-4 p-6">
      <BackCrumb parent={{ label: 'Devices', to: '/devices', search: onboarding && { tab: 'onboarding' } }} title={device.display_name} />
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
            {onboarding && <Badge color="blue">Onboarding</Badge>}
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
        <div className="flex gap-2">
          {editable && (
            <Button variant="outlined" size="sm" icon={<Pencil />} onClick={() => navigate({ to: '/devices/$id/edit', params: { id: idParam } })}>
              Edit
            </Button>
          )}
          <RefetchButton host={device} />
          {editable && (
            <ActionMenu items={actions} label="Actions" className="flex h-8 cursor-pointer items-center gap-2 rounded-lg bg-accent px-3 text-sm text-white transition hover:bg-accent-hover">
              Actions
              <ChevronDown className="size-4" strokeWidth={1.5} />
            </ActionMenu>
          )}
        </div>
      </div>

      <div className="w-72">
        <SegmentedControl
          label="Show"
          value={tab}
          onChange={(t) => navigate({ search: { tab: t === 'details' ? undefined : t }, replace: true })}
          options={[{ value: 'details', label: 'Details' }, { value: 'software', label: 'Software' }]}
        />
      </div>

      {tab === 'software' ? (
        <SoftwareCard hostId={id} />
      ) : (
      <div className="grid gap-4 lg:grid-cols-12">
        <div className="flex min-w-0 flex-col gap-4 lg:col-span-8">
          {onboarding && <OnboardingCard device={device} onboarding={onboarding} group={groupName ?? 'No group'} windows={windows} editable={editable} onUsedBy={open('used_by')} />}
          <Policies host={device} />
          <Details host={device} />
          <Apps hostId={id} hostName={device.display_name || device.hostname} editable={editable} />
          <Runs hostId={id} hostName={device.display_name} editable={editable} />
        </div>
        <div className="flex min-w-0 flex-col gap-4 lg:col-span-4">
          <UsedBy hostId={id} editable={editable} onEdit={open('used_by')} />
          {windows && <RecoveryKeyCard hostId={id} canReveal={editable} onReplace={open('replace_key')} locked={lockLive} />}
          {windows && <AgentProtectionCard hostId={id} hostName={device.display_name} editable={editable} />}
          <Accounts host={device} />
        </div>
      </div>
      )}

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
