import { getRouteApi, Link } from '@tanstack/react-router'
import { Ban, Play } from 'lucide-react'
import type { ReactNode } from 'react'
import { canEdit, useMe } from '../api/auth'
import { hasAnswered, isBuiltInScript, useAllHosts, useHostScriptActivities, useScriptResult, useScriptRuns, useScripts, type ScriptRun } from '../api/fleet'
import Badge from '../components/Badge'
import { Button } from '../components/Button'
import Card from '../components/Card'
import { CodeBlock, DetailHeader, DetailState, Facts } from '../components/Detail'
import NotFound from '../components/NotFound'
import { askRunScript } from '../utils/feedback'
import { formatDateTime, formatRelative } from '../utils/format'
import { askCancelRun, canCancelWaiting, ONE_TIME, resultOf, runStartedBy } from './scriptRuns'

const route = getRouteApi('/script-runs/$executionId')

const seconds = (s: number) => (s < 60 ? `${s} s` : `${Math.floor(s / 60)} min ${s % 60} s`)

export default function ScriptRunPage() {
  const { executionId } = route.useParams()
  const { name } = route.useSearch()
  const navigate = route.useNavigate()
  const { data: me } = useMe()
  const result = useScriptResult(executionId)
  const runs = useScriptRuns()
  const scripts = useScripts()
  const ours: ScriptRun | undefined = runs.data?.find((r) => r.execution_id === executionId)

  const r = result.data
  const activities = useHostScriptActivities(r?.host_id ?? 0)
  const activity = activities.data?.find((a) => a.execution_id === executionId)
  // Fleet's result knows only the computer's own name, not the one IT gave it.
  const hosts = useAllHosts()
  const hostName = hosts.data?.find((h) => h.id === r?.host_id)?.display_name || ours?.host_name || r?.hostname || `Device ${r?.host_id}`
  const deviceCrumb = r ? { label: hostName, to: '/devices/$id' as const, params: { id: String(r.host_id) } } : null
  const crumb = [{ label: 'Devices', to: '/devices' as const }, ...(deviceCrumb ? [deviceCrumb] : [])]
  // Fleet has a page for a run that waits or answered: without one, and without an answer in our own list, it was canceled.
  if (!r && ours && ours.exit_code === null && result.error && 'status' in result.error && result.error.status === 404) {
    const device = { label: ours.host_name, to: '/devices/$id' as const, params: { id: String(ours.host_id) } }
    return <NotFound crumb={ours.host_exists ? [...crumb, device] : crumb} title="This run was canceled" description="Fleet keeps nothing more about a canceled run." />
  }
  if (!r) return <DetailState crumb={crumb} query={result} noun="script run" />

  const known = ours?.script_name || (activity?.saved && activity.script_name) || scripts.data?.find((s) => s.id === r.script_id)?.name
  // Not saved in Fleet (any more) and not one of Fleet's own.
  const oneTime = r.script_id == null && !!runs.data && !ours && !!r.script_contents && !isBuiltInScript(r.script_contents)
  const title = known || name || (oneTime ? ONE_TIME : 'Script run')
  const canceled = !!ours?.finished_at && ours.exit_code === null && r.exit_code === null
  const status = resultOf(r, canceled)
  // Fleet's own label already carries the exit code, shown on its own line below.
  const statusLabel = status.label.replace(/ \(exit code .*\)$/, '')
  const finished = hasAnswered(r)
  const cancelable = canEdit(me) && !finished && !!activity?.waiting && canCancelWaiting(ours)

  return (
    <div className="flex flex-col gap-4 p-6">
      <DetailHeader
        crumb={crumb}
        title={title}
        badges={<Badge color={status.color}>{statusLabel}</Badge>}
        subtitle={<>Asked <span title={formatDateTime(r.created_at)}>{formatRelative(r.created_at)}</span></>}
        actions={
          oneTime && finished && canEdit(me) ? (
            <Button size="sm" variant="outlined" icon={<Play />} onClick={() => askRunScript({ hostIds: [r.host_id], text: r.script_contents })}>Edit and run again</Button>
          ) : cancelable && (
            <Button
              size="sm"
              variant="red-outlined"
              icon={<Ban />}
              onClick={() =>
                askCancelRun({
                  hostId: r.host_id, hostName, executionId, name: title, ours,
                  // Fleet may keep no page for a run that never started.
                  onDone: () => navigate({ to: '/devices/$id', params: { id: String(r.host_id) } }),
                })
              }
            >
              Cancel run
            </Button>
          )
        }
      />
      <Facts
        items={[
          ['Device', <Link to="/devices/$id" params={{ id: String(r.host_id) }} className="text-text-1 underline-offset-2 hover:underline">{hostName}</Link>],
          ['Exit code', r.exit_code ?? '', { tone: r.exit_code ? 'red' : undefined }],
          ['Run time', finished && r.runtime ? seconds(r.runtime) : ''],
          ['Started by', ours ? runStartedBy(ours) : activity?.actor ?? (activity?.policy_name ? `Policy: ${activity.policy_name}` : '')],
          ['Asked at', formatDateTime(r.created_at)],
          ['Finished at', ours?.finished_at ? formatDateTime(ours.finished_at) : ''],
          ...(ours?.policy_id
            ? [['Policy', <Link to="/policies/$id" params={{ id: String(ours.policy_id) }} className="text-text-1 underline-offset-2 hover:underline">{ours.policy_name || 'Policy'}</Link>] as [string, ReactNode]]
            : []),
          ...(r.message ? [['Message', r.message, { wide: true }] as [string, string, { wide: boolean }]] : []),
        ]}
      />
      <Card title="Output">
        <CodeBlock text={r.output} empty={finished ? 'The script wrote nothing.' : 'No output yet: the device has not run it.'} />
      </Card>
      <Card title="Script">
        <CodeBlock text={r.script_contents} empty="Fleet no longer has the script's text." />
      </Card>
    </div>
  )
}
