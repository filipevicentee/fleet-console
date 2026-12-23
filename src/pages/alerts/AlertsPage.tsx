import { useState } from 'react'
import { ModalPresence } from '../../components/Modal'
import { getRouteApi } from '@tanstack/react-router'
import { Ban, Check, Download, ExternalLink } from 'lucide-react'
import { canEdit, useMe } from '../../api/auth'
import { allNotifications, allScriptRuns, hostSearchText, useAllHosts, useAutomation, useNotificationLists, useScriptRuns, type ScriptRun } from '../../api/fleet'
import Badge from '../../components/Badge'
import type { ColumnDef } from '../../components/DataList'
import ListPage from '../../components/ListPage'
import SegmentedControl from '../../components/SegmentedControl'
import Toggle from '../../components/Toggle'
import { formatDateTime } from '../../utils/format'
import { clientList } from '../../utils/clientList'
import { LAST_OPTIONS, matchesFilters, matchesTime, type FilterField, type Filters, type Matchers } from '../../utils/filters'
import { markDone, setAutomationEnabled } from '../../api/actions'
import { confirmAction, runAction } from '../../utils/feedback'
import InstallOnDeviceDialog from './InstallOnDeviceDialog'
import { askCancelRun, canCancel, forkRunResult, matchesResult, RESULT_FILTERS, runStartedBy, STARTED_BY_FILTERS } from '../scriptRuns'
import type { AlertsSearch } from './alertsSearch'
import { isNotificationType, sentence, severityOf, SEVERITY_BADGE, STATES, statusText, TYPE_LABELS, type Notification } from './notificationTypes'

const route = getRouteApi('/alerts/')

const when = <T extends { created_at?: string; queued_at?: string }>(key: 'created_at' | 'queued_at'): ColumnDef<T> => ({
  key, label: 'When', width: '130px', format: 'relative',
})

// One line per entry, as in the other lists; everything else is on the entry's own page.
const notificationColumns: ColumnDef<Notification>[] = [
  {
    key: 'severity', label: 'Severity', width: '110px',
    render: (n) => {
      const sev = SEVERITY_BADGE[severityOf(n.type)]
      // A closed entry keeps its level, greyed, so the open ones stand out.
      return <Badge color={n.needs_attention && !n.open ? 'gray' : sev.color}>{sev.label}</Badge>
    },
    exportValue: (n) => SEVERITY_BADGE[severityOf(n.type)].label,
  },
  { key: 'type', label: 'Type', width: 'minmax(150px, 1fr)', render: (n) => TYPE_LABELS[n.type] ?? n.type, exportValue: (n) => TYPE_LABELS[n.type] ?? n.type },
  { key: 'host_name', label: 'Device', width: 'minmax(130px, 1fr)' },
  {
    key: 'what', label: 'What happened', width: 'minmax(260px, 3fr)',
    render: (n) => <span className="block truncate" title={sentence(n)}>{sentence(n)}</span>,
    exportValue: (n) => [sentence(n), n.detail, n.link].filter(Boolean).join(' | '),
  },
  when('created_at'),
  {
    key: 'status', label: 'Status', width: 'minmax(130px, 1fr)',
    render: (n) => (
      <span className={`block truncate ${n.open ? 'text-text-1' : 'text-text-3'}`} title={n.closed_at && formatDateTime(n.closed_at)}>
        {n.needs_attention ? statusText(n) : '-'}
      </span>
    ),
    exportValue: statusText,
  },
]

const runColumns: ColumnDef<ScriptRun>[] = [
  when('queued_at'),
  { key: 'host_name', label: 'Device', width: 'minmax(140px, 1fr)' },
  { key: 'script_name', label: 'Script', width: 'minmax(200px, 1.5fr)' },
  { key: 'started_by', label: 'Started by', width: 'minmax(220px, 1.5fr)', render: runStartedBy, exportValue: runStartedBy },
  {
    key: 'result', label: 'Result', width: 'minmax(170px, 1fr)',
    render: (r) => {
      const res = forkRunResult(r)
      return <Badge color={res.color}>{res.label}</Badge>
    },
    exportValue: (r) => forkRunResult(r).label,
  },
]

const TIME: FilterField = { id: 'time', label: 'Time', single: true, options: LAST_OPTIONS }

const notificationFilters: FilterField[] = [
  { id: 'state', label: 'State', options: STATES },
  TIME,
  { id: 'type', label: 'Type', options: Object.entries(TYPE_LABELS).map(([value, label]) => ({ value, label })).sort((a, b) => a.label.localeCompare(b.label)) },
]
const notificationMatchers: Matchers<Notification> = {
  state: (n, v) => !!STATES.find((s) => s.value === v)?.matches(n),
  type: (n, v) => n.type === v,
  time: (n, v) => matchesTime(n.created_at, v),
}
// What is still to be dealt with, until the user picks something else.
const STARTS_WITH: Filters = { state: ['open'] }

const runFilters: FilterField[] = [
  { id: 'by', label: 'Started by', options: [...STARTED_BY_FILTERS] },
  { id: 'result', label: 'Result', options: [...RESULT_FILTERS] },
  TIME,
]
const runMatchers: Matchers<ScriptRun> = {
  by: (r, v) => r.source === v,
  result: matchesResult,
  time: (r, v) => matchesTime(r.queued_at, v),
}

export default function AlertsPage() {
  const search = route.useSearch()
  const navigate = route.useNavigate()
  const setSearch = (patch: Partial<AlertsSearch>) => navigate({ search: (prev) => ({ ...prev, ...patch }), replace: true })
  const { data: me } = useMe()
  const editable = canEdit(me)
  const tab = search.tab ?? 'notifications'
  const automation = useAutomation()
  const automatic = automation.data?.enabled ?? false
  const automaticText = automatic ? 'Automatic script runs are on' : 'Automatic script runs are off'
  const runs = useScriptRuns()
  const filters = search.filters ?? STARTS_WITH
  // Without a state every list is asked for by itself, so that no open entry is lost behind 500 newer ones.
  const shows = [...new Set(STATES.filter((s) => !filters.state?.length || filters.state.includes(s.value)).map((s) => s.show))]
  const wanted = { shows, types: (filters.type ?? []).filter(isNotificationType) }
  const notifications = useNotificationLists(wanted)
  // A search is by device, as on the Devices page; a deleted device is only known by the name in the entry.
  const hosts = useAllHosts(!!search.q)
  const hostText = new Map((hosts.data ?? []).map((h) => [h.id, hostSearchText(h)]))
  const deviceText = (r: { host_id: number; host_name: string }) => [r.host_name, ...(hostText.get(r.host_id) ?? [])]
  const searching = !!search.q && hosts.isPending
  const [installFor, setInstallFor] = useState<Notification | null>(null)

  const tabs = (
    <SegmentedControl
      label="Show"
      value={tab}
      onChange={(t) => setSearch({ tab: t === 'notifications' ? undefined : t, page: undefined, q: undefined, filters: undefined })}
      options={[{ value: 'notifications', label: 'Notifications' }, { value: 'runs', label: 'Automatic runs' }]}
    />
  )

  if (tab === 'runs') {
    const { rows, total } = clientList(runs.data ?? [], search, deviceText, runMatchers)
    const open = (r: ScriptRun) => navigate({ to: '/script-runs/$executionId', params: { executionId: r.execution_id }, search: { name: r.script_name } })
    return (
      <ListPage
        title="Alerts"
        toolbar={
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div className="w-72">{tabs}</div>
            {editable ? (
              <Toggle
                checked={automatic}
                disabled={automation.isPending}
                onChange={(on) =>
                  confirmAction({
                    title: on ? 'Turn automatic script runs on?' : 'Turn automatic script runs off?',
                    description: on
                      ? 'Policies set to run a script on failure start running it on failing devices again.'
                      : 'No policy runs a script by itself until this is turned on again. Notifications still come.',
                    confirmLabel: on ? 'Turn on' : 'Turn off',
                    run: () => setAutomationEnabled(on),
                    done: on ? 'Automatic script runs are on.' : 'Automatic script runs are off.',
                  })
                }
                label={automaticText}
              />
            ) : (
              automation.data && <Badge color={automatic ? 'green' : 'gray'}>{automaticText}</Badge>
            )}
          </div>
        }
        selectable={false}
        exportAs={{ name: 'automatic-runs.csv', rows: async () => (await allScriptRuns()).filter((r) => matchesFilters(r, search.filters ?? {}, runMatchers)) }}
        search={search}
        setSearch={setSearch}
        searchHint="Name, serial or user"
        filterFields={runFilters}
        columns={runColumns}
        rows={rows}
        total={total}
        loading={runs.isPending || searching}
        error={runs.error}
        noun="runs"
        emptyHint="Scripts that run because a device failed a policy, and the built-in scripts, are listed here."
        onRowClick={open}
        rowActions={(r) => [
          { label: 'Open', icon: ExternalLink, onSelect: () => open(r) },
          ...(editable && canCancel(r)
            ? [{ label: 'Cancel run', icon: Ban, destructive: true, onSelect: () => askCancelRun({ hostId: r.host_id, hostName: r.host_name, executionId: r.execution_id, name: r.script_name, ours: r }) }]
            : []),
        ]}
      />
    )
  }

  const { rows, total } = clientList(notifications.data as Notification[], { ...search, filters }, deviceText, notificationMatchers)
  const open = (n: Notification) => navigate({ to: '/alerts/$id', params: { id: String(n.id) }, search: { type: n.type } })

  return (
    <>
    <ListPage
      title="Alerts"
      toolbar={<div className="w-72">{tabs}</div>}
      selectable={editable}
      exportAs={{ name: 'notifications.csv', rows: async () => ((await allNotifications(wanted)) as Notification[]).filter((n) => matchesFilters(n, filters, notificationMatchers)) }}
      search={search}
      setSearch={setSearch}
      searchHint="Name, serial or user"
      filterFields={notificationFilters}
      defaultFilters={STARTS_WITH}
      columns={notificationColumns}
      rows={rows}
      total={total}
      loading={notifications.isPending || searching}
      error={notifications.error}
      noun="notifications"
      emptyHint={search.filters ? 'Nothing here yet.' : 'Nothing is open.'}
      onRowClick={open}
      rowActions={(n) => [
        { label: 'Open', icon: ExternalLink, onSelect: () => open(n) },
        ...(editable && n.open && n.type === 'app_requested' && n.host_exists ? [{ label: 'Install', icon: Download, onSelect: () => setInstallFor(n) }] : []),
        ...(editable && n.open ? [{ label: 'Mark as done', icon: Check, onSelect: () => runAction(() => markDone([n.id]), 'Marked as done.') }] : []),
      ]}
      bulkActions={
        editable
          ? (sel) => {
              // Records cannot be marked as done: only what needs attention and is still open.
              const ids = sel.filter((n) => n.open).map((n) => n.id)
              return ids.length ? [{ label: ids.length < sel.length ? `Mark ${ids.length} open as done` : 'Mark as done', icon: Check, onSelect: () => runAction(() => markDone(ids), ids.length === 1 ? 'Marked as done.' : `${ids.length} marked as done.`) }] : []
            }
          : undefined
      }
    />
    <ModalPresence>{installFor && <InstallOnDeviceDialog hostId={installFor.host_id} hostName={installFor.host_name} platform={installFor.host_platform} requested={installFor.subject} onClose={() => setInstallFor(null)} />}</ModalPresence>
    </>
  )
}
