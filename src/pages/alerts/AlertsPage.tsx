import { getRouteApi } from '@tanstack/react-router'
import { Check, Download } from 'lucide-react'
import { Button } from '../../components/Button'
import type { ColumnDef } from '../../components/DataList'
import Dropdown from '../../components/Dropdown'
import ListPage from '../../components/ListPage'
import SegmentedControl from '../../components/SegmentedControl'
import Toggle from '../../components/Toggle'
import { formatDateTime, formatRelative } from '../../utils/format'
import type { ListSearch } from '../../utils/listSearch'
import { PAGE_SIZES } from '../../utils/pagination'
import { todo } from '../placeholder'
import { sentence, SHOW_OPTIONS, TYPE_LABELS, type Notification, type NotificationType, type Show } from './notificationTypes'
import { useAutomation, useNotifications, useScriptRuns, type ScriptRun } from '../../api/fleet'
import type { AlertsSearch } from './alertsSearch'

const route = getRouteApi('/alerts')

const TYPE_OPTIONS = [
  { value: '', label: 'All types' },
  ...(Object.keys(TYPE_LABELS) as NotificationType[]).map((value) => ({ value, label: TYPE_LABELS[value] })),
]

const when = <T extends { created_at?: string; queued_at?: string }>(key: 'created_at' | 'queued_at'): ColumnDef<T> => ({
  key, label: 'When', width: '160px', format: 'relative',
})

const notificationColumns: ColumnDef<Notification>[] = [
  when('created_at'),
  { key: 'type', label: 'Type', width: 'minmax(150px, 1fr)', render: (n) => TYPE_LABELS[n.type] ?? n.type, exportValue: (n) => TYPE_LABELS[n.type] ?? n.type },
  {
    key: 'what', label: 'What happened', width: 'minmax(320px, 3fr)',
    render: (n) => (
      <div className="flex min-w-0 flex-col py-1">
        <span className="truncate text-text-1">{sentence(n)}</span>
        {n.detail && <span className="truncate text-xs text-text-3" title={n.detail}>{n.detail}</span>}
        {/* What a person typed at a device: text to read and copy, never a link to click. */}
        {n.link && <span className="truncate text-xs text-text-3" title={n.link}>{n.link}</span>}
      </div>
    ),
    exportValue: (n) => [sentence(n), n.detail, n.link].filter(Boolean).join(' | '),
  },
  {
    key: 'status', label: 'Status', width: 'minmax(230px, 1.5fr)',
    render: (n) => {
      if (!n.needs_attention) return <span className="text-text-3">For information</span>
      if (n.open) {
        return (
          <div className="relative z-10 flex gap-2">
            {n.type === 'app_requested' && (
              <Button size="sm" icon={<Download />} onClick={todo}>
                Install
              </Button>
            )}
            <Button variant="outlined" size="sm" icon={<Check />} onClick={todo}>
              Done
            </Button>
          </div>
        )
      }
      return (
        <span className="truncate text-text-3" title={n.closed_at && formatDateTime(n.closed_at)}>
          {n.closed_by === 'resolved' ? 'Resolved' : `Done by ${n.closed_by ?? 'someone'}`}
          {n.closed_at && ` · ${formatRelative(n.closed_at)}`}
        </span>
      )
    },
    exportValue: (n) => (!n.needs_attention ? 'For information' : n.open ? 'Open' : n.closed_by === 'resolved' ? 'Resolved' : `Done by ${n.closed_by ?? 'someone'}`),
  },
]

function runResult(r: ScriptRun) {
  if (!r.finished_at) return { label: 'Waiting for the device', color: 'text-text-3' }
  if (r.exit_code === null) return { label: 'Canceled', color: 'text-text-3' }
  return r.exit_code === 0 ? { label: 'Ran', color: 'text-text-1' } : { label: `Failed (exit code ${r.exit_code})`, color: 'text-destructive' }
}

function runStartedBy(r: ScriptRun) {
  if (r.source === 'policy') return `Policy: ${r.policy_name ?? 'deleted policy'}`
  if (r.source === 'user') return r.user_email ?? 'A user'
  if (r.source === 'device') return r.user_email ? `${r.user_email}, at the device` : "The device's user"
  return 'Fleet, as a follow-up'
}

const runColumns: ColumnDef<ScriptRun>[] = [
  when('queued_at'),
  { key: 'host_name', label: 'Device', width: 'minmax(140px, 1fr)' },
  { key: 'script_name', label: 'Script', width: 'minmax(200px, 1.5fr)' },
  { key: 'started_by', label: 'Started by', width: 'minmax(220px, 1.5fr)', render: runStartedBy, exportValue: runStartedBy },
  {
    key: 'result', label: 'Result', width: 'minmax(170px, 1fr)',
    render: (r) => {
      const res = runResult(r)
      return <span className={res.color}>{res.label}</span>
    },
    exportValue: (r) => runResult(r).label,
  },
]

const page = <T,>(rows: T[], s: ListSearch) => {
  const per = s.perPage ?? PAGE_SIZES[0]
  const start = ((s.page ?? 1) - 1) * per
  return rows.slice(start, start + per)
}

const matchesQ = (q: string | undefined, ...texts: (string | undefined)[]) =>
  !q || texts.some((t) => t?.toLowerCase().includes(q.toLowerCase()))

export default function AlertsPage() {
  const search = route.useSearch()
  const navigate = route.useNavigate()
  const setSearch = (patch: Partial<AlertsSearch>) => navigate({ search: (prev) => ({ ...prev, ...patch }), replace: true })
  const tab = search.tab ?? 'notifications'
  const show = search.show ?? 'attention'
  const automation = useAutomation()
  const automatic = automation.data?.enabled ?? false
  const runs = useScriptRuns()
  const notifications = useNotifications(show, search.type)

  const tabs = (
    <SegmentedControl
      label="Show"
      value={tab}
      onChange={(t) => setSearch({ tab: t === 'notifications' ? undefined : t, page: undefined, q: undefined })}
      options={[{ value: 'notifications', label: 'Notifications' }, { value: 'runs', label: 'Automatic runs' }]}
    />
  )

  if (tab === 'runs') {
    const rows = (runs.data ?? []).filter((r) => matchesQ(search.q, r.host_name, r.script_name, runStartedBy(r)))
    return (
      <ListPage
        title="Alerts"
        toolbar={
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div className="w-72">{tabs}</div>
            {/* TODO: PUT /custom/automation (next round, with the other saves) */}
            <Toggle checked={automatic} onChange={todo} label={automatic ? 'Automatic script runs are on' : 'Automatic script runs are off'} />
          </div>
        }
        selectable={false}
        exportName="automatic-runs.csv"
        search={search}
        setSearch={setSearch}
        columns={runColumns}
        rows={page(rows, search)}
        total={rows.length}
        loading={runs.isPending}
        error={runs.error}
        noun="runs"
        emptyHint="Scripts that run because a device failed a policy, and the built-in scripts, are listed here."
      />
    )
  }

  // The server filters by status and type; the search box filters what came back.
  const rows = ((notifications.data?.notifications ?? []) as Notification[]).filter((n) => matchesQ(search.q, sentence(n), n.detail, TYPE_LABELS[n.type]))

  return (
    <ListPage
      title="Alerts"
      toolbar={
        <div className="flex flex-wrap items-center gap-3">
          <div className="w-72">{tabs}</div>
          <div className="w-[32rem]">
            <SegmentedControl<Show> label="Status" value={show} onChange={(v) => setSearch({ show: v === 'attention' ? undefined : v, page: undefined })} options={SHOW_OPTIONS} />
          </div>
          <div className="w-56">
            <Dropdown
              options={TYPE_OPTIONS}
              value={search.type ?? ''}
              searchable
              placeholder="All types"
              onChange={(v) => setSearch({ type: v ? (v as NotificationType) : undefined, page: undefined })}
            />
          </div>
        </div>
      }
      exportName="notifications.csv"
      search={search}
      setSearch={setSearch}
      columns={notificationColumns}
      rows={page(rows, search)}
      total={rows.length}
      loading={notifications.isPending}
      error={notifications.error}
      noun={search.type ? `"${TYPE_LABELS[search.type]}" entries` : 'notifications'}
      emptyHint={show === 'attention' ? 'Nothing needs attention.' : 'Nothing here yet.'}
      bulkActions={() => [{ label: 'Mark as done', icon: Check, onSelect: todo }]}
    />
  )
}
