import { useState } from 'react'
import { ModalPresence } from '../../components/Modal'
import { getRouteApi } from '@tanstack/react-router'
import { Check, Download, ExternalLink } from 'lucide-react'
import { canEdit, useMe } from '../../api/auth'
import { useAutomation, useNotifications, useScriptRuns, type ScriptRun } from '../../api/fleet'
import Badge from '../../components/Badge'
import type { ColumnDef } from '../../components/DataList'
import Dropdown from '../../components/Dropdown'
import ListPage from '../../components/ListPage'
import SegmentedControl from '../../components/SegmentedControl'
import Toggle from '../../components/Toggle'
import { formatDateTime } from '../../utils/format'
import type { ListSearch } from '../../utils/listSearch'
import { PAGE_SIZES } from '../../utils/pagination'
import { markDone, setAutomationEnabled } from '../../api/actions'
import { confirmAction, runAction } from '../../utils/feedback'
import InstallOnDeviceDialog from './InstallOnDeviceDialog'
import { forkRunResult, matchesResult, RESULT_FILTERS, runStartedBy, STARTED_BY_FILTERS } from '../scriptRuns'
import type { AlertsSearch } from './alertsSearch'
import {
  sentence, severityOf, SEVERITY_BADGE, SHOW_OPTIONS, statusText, TYPE_LABELS, typesFor, type Notification, type NotificationType, type Show,
} from './notificationTypes'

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
  const { data: me } = useMe()
  const editable = canEdit(me)
  const tab = search.tab ?? 'notifications'
  const show = search.show ?? 'attention'
  const automation = useAutomation()
  const automatic = automation.data?.enabled ?? false
  const automaticText = automatic ? 'Automatic script runs are on' : 'Automatic script runs are off'
  const runs = useScriptRuns()
  const notifications = useNotifications(show, search.type)
  const [installFor, setInstallFor] = useState<Notification | null>(null)

  const tabs = (
    <SegmentedControl
      label="Show"
      value={tab}
      onChange={(t) => setSearch({ tab: t === 'notifications' ? undefined : t, page: undefined, q: undefined, show: undefined, type: undefined, by: undefined, result: undefined })}
      options={[{ value: 'notifications', label: 'Notifications' }, { value: 'runs', label: 'Automatic runs' }]}
    />
  )

  if (tab === 'runs') {
    const rows = (runs.data ?? []).filter(
      (r) => (!search.by || r.source === search.by) && (!search.result || matchesResult(r, search.result)) && matchesQ(search.q, r.host_name, r.script_name, runStartedBy(r)),
    )
    return (
      <ListPage
        title="Alerts"
        toolbar={
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div className="flex flex-wrap items-center gap-3">
              <div className="w-72">{tabs}</div>
              <div className="w-52">
                <Dropdown
                  options={[{ value: '', label: 'Started by anyone' }, ...STARTED_BY_FILTERS]}
                  value={search.by ?? ''}
                  onChange={(v) => setSearch({ by: (v || undefined) as AlertsSearch['by'], page: undefined })}
                />
              </div>
              <div className="w-44">
                <Dropdown
                  options={[{ value: '', label: 'Any result' }, ...RESULT_FILTERS]}
                  value={search.result ?? ''}
                  onChange={(v) => setSearch({ result: (v || undefined) as AlertsSearch['result'], page: undefined })}
                />
              </div>
            </div>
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
        onRowClick={(r) => navigate({ to: '/script-runs/$executionId', params: { executionId: r.execution_id }, search: { name: r.script_name } })}
      />
    )
  }

  // The server filters by status and type; the search box filters what came back.
  const rows = ((notifications.data?.notifications ?? []) as Notification[]).filter((n) => matchesQ(search.q, sentence(n), n.detail, TYPE_LABELS[n.type]))
  const typeOptions = [{ value: '', label: 'All types' }, ...typesFor(show).map((value) => ({ value, label: TYPE_LABELS[value] }))]
  const open = (n: Notification) => navigate({ to: '/alerts/$id', params: { id: String(n.id) }, search: { type: n.type } })

  return (
    <>
    <ListPage
      title="Alerts"
      toolbar={
        <div className="flex flex-wrap items-center gap-3">
          <div className="w-72">{tabs}</div>
          <div className="w-[32rem]">
            <SegmentedControl<Show>
              label="Status"
              value={show}
              onChange={(v) =>
                // A kind that cannot have this status would only empty the list.
                setSearch({ show: v === 'attention' ? undefined : v, page: undefined, type: search.type && typesFor(v).includes(search.type) ? search.type : undefined })
              }
              options={SHOW_OPTIONS}
            />
          </div>
          <div className="w-56">
            <Dropdown
              options={typeOptions}
              value={search.type ?? ''}
              searchable
              placeholder="All types"
              onChange={(v) => setSearch({ type: v ? (v as NotificationType) : undefined, page: undefined })}
            />
          </div>
        </div>
      }
      selectable={editable}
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
