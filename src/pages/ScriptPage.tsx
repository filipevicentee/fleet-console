import { getRouteApi } from '@tanstack/react-router'
import { Download, Pencil, Trash2 } from 'lucide-react'
import { canEdit, useMe } from '../api/auth'
import { useScript, useScriptBatches, useScriptContents, useScriptRuns, type ScriptBatch, type ScriptRun } from '../api/fleet'
import Badge from '../components/Badge'
import { Button } from '../components/Button'
import Card from '../components/Card'
import DataList, { type ColumnDef } from '../components/DataList'
import { CodeBlock, DetailHeader, DetailState, Facts } from '../components/Detail'
import { formatDateTime, formatRelative } from '../utils/format'
import { deleteScripts } from '../api/actions'
import { confirmAction } from '../utils/feedback'
import { forkRunResult, runStartedBy } from './scriptRuns'

const route = getRouteApi('/scripts/$id/')

const runColumns: ColumnDef<ScriptRun>[] = [
  { key: 'queued_at', label: 'When', width: '130px', format: 'relative' },
  { key: 'host_name', label: 'Device', width: 'minmax(140px, 1fr)' },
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

const batchColumns: ColumnDef<ScriptBatch>[] = [
  { key: 'created_at', label: 'When', width: '130px', format: 'relative' },
  { key: 'targeted_host_count', label: 'Devices' },
  { key: 'ran_host_count', label: 'Ran' },
  { key: 'errored_host_count', label: 'Failed' },
  { key: 'pending_host_count', label: 'Waiting' },
]

function download(name: string, text: string) {
  const url = URL.createObjectURL(new Blob([text], { type: 'text/plain' }))
  const a = Object.assign(document.createElement('a'), { href: url, download: name })
  a.click()
  URL.revokeObjectURL(url)
}

export default function ScriptPage() {
  const { id } = route.useParams()
  const navigate = route.useNavigate()
  const { data: me } = useMe()
  const script = useScript(Number(id))
  const contents = useScriptContents(Number(id))
  const runs = useScriptRuns()
  const allBatches = useScriptBatches()
  const batches = (allBatches.data ?? []).filter((b) => b.script_id === Number(id)).slice(0, 20)
  const crumb = { label: 'Scripts', to: '/scripts' as const }
  if (!script.data) return <DetailState crumb={crumb} query={script} noun="script" />

  const s = script.data
  // Fleet free keeps no list of a saved script's runs across devices; these are the ones our server started.
  const rows = (runs.data ?? []).filter((r) => r.script_name === s.name).slice(0, 20)

  return (
    <div className="flex flex-col gap-4 p-6">
      <DetailHeader
        crumb={crumb}
        title={s.name}
        subtitle={<>Updated <span title={formatDateTime(s.updated_at)}>{formatRelative(s.updated_at)}</span></>}
        actions={
          <>
            <Button size="sm" variant="outlined" icon={<Download />} disabled={!contents.data} onClick={() => contents.data && download(s.name, contents.data)}>
              Download
            </Button>
            {canEdit(me) && <Button size="sm" variant="outlined" icon={<Pencil />} onClick={() => navigate({ to: '/scripts/$id/edit', params: { id } })}>Edit</Button>}
            {canEdit(me) && (
              <Button size="sm" variant="red-outlined" icon={<Trash2 />}
                onClick={() =>
                  confirmAction({
                    title: `Delete "${s.name}"?`,
                    description: 'Runs already waiting on devices are called off.',
                    confirmLabel: 'Delete',
                    run: async () => {
                      await deleteScripts([s.id])
                      navigate({ to: '/scripts' })
                    },
                    done: 'Script deleted.',
                  })
                }
              >
                Delete
              </Button>
            )}
          </>
        }
      />
      <Facts
        items={[
          ['Platform', s.name.endsWith('.ps1') ? 'Windows (PowerShell)' : 'macOS (shell)'],
          ['Added', formatDateTime(s.created_at)],
          ['Last updated', formatDateTime(s.updated_at)],
        ]}
      />
      <Card title="Script">
        {contents.error ? <span className="text-sm text-destructive">{contents.error.message}</span> : <CodeBlock text={contents.data} empty={contents.isPending ? 'Loading…' : 'The script is empty.'} />}
      </Card>
      {(batches.length > 0 || allBatches.isError) && (
        <Card title="Runs on several devices">
          <DataList
            rows={batches}
            columns={batchColumns}
            getId={(b) => b.batch_execution_id}
            onRowClick={(b) => navigate({ to: '/script-batches/$batchId', params: { batchId: b.batch_execution_id } })}
            emptyTitle="Could not load from Fleet"
            emptyDescription={allBatches.error?.message}
          />
        </Card>
      )}
      <Card title="Automatic runs">
        <DataList
          rows={rows}
          columns={runColumns}
          getId={(r) => r.id}
          loading={runs.isPending}
          onRowClick={(r) => navigate({ to: '/script-runs/$executionId', params: { executionId: r.execution_id }, search: { name: r.script_name } })}
          emptyTitle={runs.error ? 'Could not load from Fleet' : 'Not run automatically yet'}
          emptyDescription={runs.error?.message ?? 'Runs of this script started from a device page show on that device.'}
        />
      </Card>
    </div>
  )
}
