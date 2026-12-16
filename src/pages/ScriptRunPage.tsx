import { getRouteApi, Link } from '@tanstack/react-router'
import type { ReactNode } from 'react'
import { useHostScriptActivities, useScriptResult, useScriptRuns, useScripts, type ScriptRun } from '../api/fleet'
import Badge from '../components/Badge'
import Card from '../components/Card'
import { CodeBlock, DetailHeader, DetailState, Facts } from '../components/Detail'
import { formatDateTime, formatRelative } from '../utils/format'
import { resultOf, runStartedBy } from './scriptRuns'

const route = getRouteApi('/script-runs/$executionId')

const seconds = (s: number) => (s < 60 ? `${s} s` : `${Math.floor(s / 60)} min ${s % 60} s`)

export default function ScriptRunPage() {
  const { executionId } = route.useParams()
  const { name } = route.useSearch()
  const result = useScriptResult(executionId)
  const runs = useScriptRuns()
  const scripts = useScripts()
  const ours: ScriptRun | undefined = runs.data?.find((r) => r.execution_id === executionId)

  const r = result.data
  const activities = useHostScriptActivities(r?.host_id ?? 0)
  const activity = activities.data?.find((a) => a.execution_id === executionId)
  const deviceCrumb = r ? { label: r.hostname || `Device ${r.host_id}`, to: '/devices/$id' as const, params: { id: String(r.host_id) } } : null
  const crumb = [{ label: 'Devices', to: '/devices' as const }, ...(deviceCrumb ? [deviceCrumb] : [])]
  if (!r) return <DetailState crumb={crumb} query={result} noun="script run" />

  const title = ours?.script_name || name || activity?.script_name || scripts.data?.find((s) => s.id === r.script_id)?.name || 'Script run'
  const canceled = !!ours?.finished_at && ours.exit_code === null && r.exit_code === null
  const status = resultOf(r, canceled)
  // Fleet's own label already carries the exit code, shown on its own line below.
  const statusLabel = status.label.replace(/ \(exit code .*\)$/, '')
  const finished = r.exit_code !== null || r.host_timeout

  return (
    <div className="flex flex-col gap-4 p-6">
      <DetailHeader
        crumb={crumb}
        title={title}
        badges={<Badge color={status.color}>{statusLabel}</Badge>}
        subtitle={<>Asked <span title={formatDateTime(r.created_at)}>{formatRelative(r.created_at)}</span></>}
      />
      <Facts
        items={[
          ['Device', <Link to="/devices/$id" params={{ id: String(r.host_id) }} className="text-text-1 underline-offset-2 hover:underline">{r.hostname || `Device ${r.host_id}`}</Link>],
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
