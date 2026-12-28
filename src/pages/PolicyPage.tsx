import { useState } from 'react'
import { getRouteApi } from '@tanstack/react-router'
import { Pencil, Trash2 } from 'lucide-react'
import { canEdit, useMe } from '../api/auth'
import {
  platformLabel, useAutomation, useBuiltinPolicyIds, useGroupAssignments, useGroups, useHosts, usedBy, usePolicy, usePolicyRuns,
  type AutomationOverview, type Host, type PolicyAutomation, type ScriptRun,
} from '../api/fleet'
import Badge from '../components/Badge'
import { Button } from '../components/Button'
import Card from '../components/Card'
import DataList, { type ColumnDef } from '../components/DataList'
import { CodeBlock, DetailHeader, DetailState, Facts } from '../components/Detail'
import PolicyTest from '../components/PolicyTest'
import { formatDateTime, formatRelative } from '../utils/format'
import { EVERY_DEVICE, groupNames } from '../utils/groupChoice'
import { PAGE_SIZES } from '../utils/pagination'
import { deletePolicies } from '../api/actions'
import { confirmAction } from '../utils/feedback'
import { forkRunResult } from './scriptRuns'

const route = getRouteApi('/policies/$id/')

const duration = (min: number) =>
  min % 1440 === 0 ? `${min / 1440} day${min === 1440 ? '' : 's'}` : min % 60 === 0 ? `${min / 60} hour${min === 60 ? '' : 's'}` : `${min} min`

// "On failure" in words, as set on the Policies page.
function onFailure(a: PolicyAutomation | undefined, scripts: AutomationOverview['scripts']) {
  if (!a || a.action === 'check') return 'Check only'
  if (a.action === 'notify') return 'Notify'
  const name = (v: string) => scripts.find((s) => s.value === v)?.name ?? v
  const which = [a.script_windows && `${name(a.script_windows)} on Windows`, a.script_macos && `${name(a.script_macos)} on macOS`].filter(Boolean).join(', ')
  const tries = `${a.attempts} attempt${a.attempts === 1 ? '' : 's'}, judged again after ${duration(a.wait_minutes)}`
  return `Run ${which || 'a script'} (${tries}), then ${a.when_exhausted === 'notify' ? 'notify' : 'nothing'}${a.paused ? ' · paused' : ''}`
}

type FailingHost = Host & { used_by: string | null }
const hostColumns: ColumnDef<FailingHost>[] = [
  { key: 'display_name', label: 'Host Name', width: 'minmax(200px, 2fr)' },
  { key: 'used_by', label: 'User', width: 'minmax(200px, 1.5fr)' },
  { key: 'seen_time', label: 'Last Contact', width: '140px', format: 'relative' },
]

const runColumns: ColumnDef<ScriptRun>[] = [
  { key: 'queued_at', label: 'When', width: '130px', format: 'relative' },
  { key: 'host_name', label: 'Device', width: 'minmax(140px, 1fr)' },
  { key: 'script_name', label: 'Script', width: 'minmax(180px, 1.5fr)' },
  {
    key: 'result', label: 'Result', width: 'minmax(170px, 1fr)',
    render: (r) => {
      const res = forkRunResult(r)
      return <Badge color={res.color}>{res.label}</Badge>
    },
    exportValue: (r) => forkRunResult(r).label,
  },
]

export default function PolicyPage() {
  const { id } = route.useParams()
  const policyId = Number(id)
  const navigate = route.useNavigate()
  const { data: me } = useMe()
  const policy = usePolicy(policyId)
  const groups = useGroups()
  const assignments = useGroupAssignments()
  const automation = useAutomation()
  const runs = usePolicyRuns(policyId)
  const builtinIds = useBuiltinPolicyIds()
  const [page, setPage] = useState(1)
  const [per, setPer] = useState<number>(PAGE_SIZES[0])
  const failing = useHosts({ page, perPage: per }, { policy_id: policyId, policy_response: 'failing' })
  const crumb = { label: 'Policies', to: '/policies' as const }
  if (!policy.data) return <DetailState crumb={crumb} query={policy} noun="policy" />

  const p = policy.data
  const groupIds = assignments.data?.policy_groups[String(p.id)] ?? []
  const builtin = (builtinIds.data ?? []).includes(p.id)
  // Built-in policies: only groups and "On failure" are edited, and they go when their set is turned off.
  const editable = canEdit(me)
  const failingRows: FailingHost[] = (failing.data?.hosts ?? []).map((h) => ({ ...h, used_by: usedBy(h.device_mapping) }))

  return (
    <div className="flex flex-col gap-4 p-6">
      <DetailHeader
        crumb={crumb}
        title={p.name}
        badges={
          <>
            {builtin && <Badge color="gray">Built-in</Badge>}
            {p.failing_host_count > 0 && <Badge color="red">{p.failing_host_count} failing</Badge>}
          </>
        }
        subtitle={p.updated_at && <>Updated <span title={formatDateTime(p.updated_at)}>{formatRelative(p.updated_at)}</span>{p.author_name && ` · added by ${p.author_name}`}</>}
        actions={
          editable && (
            <>
              <Button size="sm" variant="outlined" icon={<Pencil />} onClick={() => navigate({ to: '/policies/$id/edit', params: { id } })}>Edit</Button>
              {!builtin && (
                <Button size="sm" variant="red-outlined" icon={<Trash2 />}
                  onClick={() =>
                    confirmAction({
                      title: `Delete "${p.name}"?`,
                      description: 'Its results on every device are deleted too.',
                      confirmLabel: 'Delete',
                      run: async () => {
                        await deletePolicies([p.id])
                        navigate({ to: '/policies' })
                      },
                      done: 'Policy deleted.',
                    })
                  }
                >
                  Delete
                </Button>
              )}
            </>
          )
        }
      />
      <Facts
        items={[
          ['Platform', p.platform ? p.platform.split(',').map((x) => platformLabel(x.trim())).join(', ') : 'All'],
          ['Groups', !assignments.data ? '' : groupIds.length ? groupNames(groupIds, groups.data).join(', ') : EVERY_DEVICE],
          ['Passing', p.passing_host_count],
          ['Failing', p.failing_host_count, { tone: p.failing_host_count ? 'red' : undefined }],
          ['Counts updated', p.host_count_updated_at ? formatRelative(p.host_count_updated_at) : ''],
          ['On failure', automation.data ? onFailure(automation.data.policies[String(p.id)], automation.data.scripts) : '', { wide: true }],
          ['Description', p.description, { wide: true }],
          ['Resolution', p.resolution ?? '', { wide: true }],
        ]}
      />
      <Card title="Query">
        <CodeBlock text={p.query} />
        {editable && <PolicyTest query={p.query} platforms={p.platform ? p.platform.split(',').map((x) => x.trim()) : ['darwin', 'windows']} />}
      </Card>
      <Card title={failing.data ? `Failing devices · ${failing.data.count}` : 'Failing devices'}>
        <DataList
          rows={failingRows}
          columns={hostColumns}
          getId={(h) => h.id}
          loading={failing.isPending}
          onRowClick={(h) => navigate({ to: '/devices/$id', params: { id: String(h.id) } })}
          emptyTitle={failing.error ? 'Could not load from Fleet' : 'No device fails this policy'}
          emptyDescription={failing.error?.message}
          pagination={(failing.data?.count ?? 0) > PAGE_SIZES[0] ? { page, perPage: per, total: failing.data?.count ?? 0, onPageChange: setPage, onPerPageChange: (n) => { setPer(n); setPage(1) } } : undefined}
        />
      </Card>
      <Card title="Automatic runs">
        <DataList
          rows={(runs.data ?? []).slice(0, 20)}
          columns={runColumns}
          getId={(r) => r.id}
          loading={runs.isPending}
          onRowClick={(r) => navigate({ to: '/script-runs/$executionId', params: { executionId: r.execution_id }, search: { name: r.script_name } })}
          emptyTitle={runs.error ? 'Could not load from Fleet' : 'No automatic runs for this policy'}
          emptyDescription={runs.error?.message}
        />
      </Card>
    </div>
  )
}
