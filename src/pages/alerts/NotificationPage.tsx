import { useState, type ReactNode } from 'react'
import { ModalPresence } from '../../components/Modal'
import { getRouteApi, Link, useNavigate } from '@tanstack/react-router'
import { Check, Download } from 'lucide-react'
import { canEdit, useMe } from '../../api/auth'
import { markDone } from '../../api/actions'
import { runAction } from '../../utils/feedback'
import InstallOnDeviceDialog from './InstallOnDeviceDialog'
import { useNotifications, useScriptRuns, type ScriptRun } from '../../api/fleet'
import Badge from '../../components/Badge'
import { Button } from '../../components/Button'
import Card from '../../components/Card'
import DataList, { type ColumnDef } from '../../components/DataList'
import { DetailHeader, DetailState, Facts, type Fact } from '../../components/Detail'
import { formatDateTime, formatRelative } from '../../utils/format'
import { forkRunResult, runStartedBy } from '../scriptRuns'
import { sentence, severityOf, SEVERITY_BADGE, statusText, TYPE_LABELS, type Notification } from './notificationTypes'

const route = getRouteApi('/alerts/$id')

const link = 'text-text-1 underline-offset-2 hover:underline'

const runColumns: ColumnDef<ScriptRun>[] = [
  { key: 'queued_at', label: 'When', width: '130px', format: 'relative' },
  { key: 'script_name', label: 'Script', width: 'minmax(180px, 1.5fr)' },
  { key: 'started_by', label: 'Started by', width: 'minmax(180px, 1.5fr)', render: runStartedBy, exportValue: runStartedBy },
  {
    key: 'result', label: 'Result', width: 'minmax(170px, 1fr)',
    render: (r) => {
      const res = forkRunResult(r)
      return <Badge color={res.color}>{res.label}</Badge>
    },
    exportValue: (r) => forkRunResult(r).label,
  },
]

// Scripts our server ran on the same device (for the same policy, when the entry is about one).
function RelatedRuns({ n }: { n: Notification }) {
  const navigate = useNavigate()
  const runs = useScriptRuns()
  const rows = (runs.data ?? []).filter((r) => r.host_id === n.host_id && (!n.policy_id || r.policy_id === n.policy_id)).slice(0, 10)
  return (
    <Card title={n.policy_id ? 'Automatic runs for this policy on this device' : 'Automatic runs on this device'} link={{ label: 'All automatic runs', to: '/alerts', search: { tab: 'runs' } }}>
      <DataList
        rows={rows}
        columns={runColumns}
        getId={(r) => r.id}
        loading={runs.isPending}
        onRowClick={(r) => navigate({ to: '/script-runs/$executionId', params: { executionId: r.execution_id }, search: { name: r.script_name } })}
        emptyTitle={runs.error ? 'Could not load from Fleet' : 'No automatic runs'}
        emptyDescription={runs.error?.message}
      />
    </Card>
  )
}

export default function NotificationPage() {
  const { id } = route.useParams()
  const { type } = route.useSearch()
  const { data: me } = useMe()
  const list = useNotifications('all', type)
  const [installing, setInstalling] = useState(false)
  const n = (list.data?.notifications as Notification[] | null | undefined)?.find((x) => String(x.id) === id)
  const crumb = { label: 'Alerts', to: '/alerts' as const }
  if (!n) return <DetailState crumb={crumb} query={{ isPending: list.isPending, error: list.error }} noun="notification" />

  const sev = SEVERITY_BADGE[severityOf(n.type)]
  const editable = canEdit(me)
  const closed = n.needs_attention && !n.open
  const device: ReactNode = n.host_exists ? (
    <Link to="/devices/$id" params={{ id: String(n.host_id) }} className={link}>{n.host_name}</Link>
  ) : (
    <span title="This device was deleted from Fleet">{n.host_name} (deleted)</span>
  )
  const facts: Fact[] = [
    // An entry about an app as a whole names no device.
    ...(n.host_id > 0 ? [['Device', device] as Fact] : []),
    ['When', <span title={formatDateTime(n.created_at)}>{formatDateTime(n.created_at)} · {formatRelative(n.created_at)}</span>],
    ['Status', n.needs_attention ? statusText(n) : 'For information'],
    ...(closed && n.closed_at ? [['Closed', formatDateTime(n.closed_at)] as Fact] : []),
    ...(n.policy_name
      ? [['Policy', n.policy_id ? <Link to="/policies/$id" params={{ id: String(n.policy_id) }} className={link}>{n.policy_name}</Link> : n.policy_name] as Fact]
      : []),
    ...(n.script_name ? [['Script', n.script_name] as Fact] : []),
    ...(n.actor ? [[n.type === 'app_requested' ? 'Asked by' : 'Done by', n.actor] as Fact] : []),
    ...(n.subject ? [['App', n.subject] as Fact] : []),
    // What a person typed at a device: text to read and copy, never a link to click.
    ...(n.link ? [['Web address given', <span className="select-all">{n.link}</span>, { wide: true }] as Fact] : []),
    ...(n.detail ? [[n.type === 'app_requested' ? 'Why' : 'Details', n.detail, { wide: true }] as Fact] : []),
  ]

  return (
    <div className="flex flex-col gap-4 p-6">
      <DetailHeader
        crumb={crumb}
        title={TYPE_LABELS[n.type] ?? n.type}
        badges={
          <>
            <Badge color={closed ? 'gray' : sev.color}>{sev.label}</Badge>
            {n.needs_attention && <Badge color={n.open ? sev.color : 'green'}>{n.open ? 'Open' : statusText(n)}</Badge>}
          </>
        }
        subtitle={sentence(n)}
        actions={
          editable &&
          n.open && (
            <>
              {n.type === 'app_requested' && n.host_exists && (
                <Button size="sm" icon={<Download />} onClick={() => setInstalling(true)}>
                  Install on this device
                </Button>
              )}
              <Button size="sm" variant="outlined" icon={<Check />} onClick={() => runAction(() => markDone([n.id]), 'Marked as done.')}>
                Mark as done
              </Button>
            </>
          )
        }
      />
      <Facts items={facts} />
      {n.host_id > 0 && <RelatedRuns n={n} />}
      <ModalPresence>{installing && <InstallOnDeviceDialog hostId={n.host_id} hostName={n.host_name} platform={n.host_platform} requested={n.subject} onClose={() => setInstalling(false)} />}</ModalPresence>
    </div>
  )
}
