import { useState } from 'react'
import { getRouteApi } from '@tanstack/react-router'
import { Ban } from 'lucide-react'
import { cancelBatch } from '../api/actions'
import { canEdit, useMe } from '../api/auth'
import { useAllHosts, useScriptBatch, type BatchDevice } from '../api/fleet'
import type { BadgeMap } from '../components/Badge'
import { Button } from '../components/Button'
import Card from '../components/Card'
import DataList, { type ColumnDef } from '../components/DataList'
import { DetailHeader, DetailState, Facts } from '../components/Detail'
import { confirmAction } from '../utils/feedback'
import { formatDateTime, formatRelative } from '../utils/format'
import { PAGE_SIZES } from '../utils/pagination'

const route = getRouteApi('/script-batches/$batchId')

const devices = (n: number) => (n === 1 ? '1 device' : `${n} devices`)

const RESULTS: BadgeMap = {
  errored: { label: 'Failed', color: 'red' },
  incompatible: { label: 'Cannot run scripts', color: 'red' },
  pending: { label: 'Waiting for the device', color: 'yellow' },
  canceled: { label: 'Canceled', color: 'gray' },
  ran: { label: 'Ran', color: 'green' },
}
const ORDER = Object.keys(RESULTS) // what went wrong first

const columns: ColumnDef<BatchDevice>[] = [
  { key: 'display_name', label: 'Device', width: 'minmax(180px, 1fr)' },
  { key: 'script_status', label: 'Result', width: '190px', badge: RESULTS },
  { key: 'script_output_preview', label: 'Output', width: 'minmax(220px, 2fr)' },
  { key: 'script_executed_at', label: 'Finished', width: '140px', format: 'relative' },
]

export default function ScriptBatchPage() {
  const { batchId } = route.useParams()
  const navigate = route.useNavigate()
  const { data: me } = useMe()
  const run = useScriptBatch(batchId)
  const hosts = useAllHosts()
  const [page, setPage] = useState(1)
  const [per, setPer] = useState<number>(PAGE_SIZES[0])
  const scripts = { label: 'Scripts', to: '/scripts' as const }
  if (!run.data) return <DetailState crumb={scripts} query={run} noun="run" />

  const { batch } = run.data
  // Fleet's result knows only the computer's own name, the list of devices the one IT gave it.
  const rows = run.data.devices
    .map((d) => ({ ...d, display_name: hosts.data?.find((h) => h.id === d.id)?.display_name ?? d.display_name }))
    .sort((a, b) => ORDER.indexOf(a.script_status) - ORDER.indexOf(b.script_status) || a.display_name.localeCompare(b.display_name, undefined, { numeric: true }))
  const count = (status: BatchDevice['script_status']) => rows.filter((d) => d.script_status === status).length
  const waiting = rows.filter((d) => d.script_status === 'pending')
  const gone = batch.targeted_host_count - rows.length

  return (
    <div className="flex flex-col gap-4 p-6">
      <DetailHeader
        crumb={[scripts, { label: batch.script_name, to: '/scripts/$id', params: { id: String(batch.script_id) } }]}
        title={`Run on ${devices(batch.targeted_host_count)}`}
        subtitle={<>Asked <span title={formatDateTime(batch.created_at)}>{formatRelative(batch.created_at)}</span>{gone > 0 && ` · ${devices(gone)} deleted from Fleet since`}</>}
        actions={
          canEdit(me) && waiting.length > 0 && (
            <Button
              size="sm"
              variant="red-outlined"
              icon={<Ban />}
              onClick={() =>
                confirmAction({
                  title: `Cancel "${batch.script_name}" on ${devices(waiting.length)}?`,
                  description: 'The devices still waiting will not be asked to run it. If one already has it, it still finishes, and Fleet ignores the result.',
                  confirmLabel: 'Cancel run',
                  keepLabel: 'Keep it',
                  run: () => cancelBatch(batchId, waiting),
                  done: 'Run canceled.',
                })
              }
            >
              Cancel run
            </Button>
          )
        }
      />
      <Facts
        title="Result"
        items={[
          ['Ran', count('ran')],
          ['Failed', count('errored'), { tone: count('errored') ? 'red' : undefined }],
          ['Waiting', waiting.length],
          ...(count('canceled') ? [['Canceled', count('canceled')] as [string, number]] : []),
          ...(count('incompatible') ? [['Cannot run scripts', count('incompatible'), { tone: 'red' }] as [string, number, { tone: 'red' }]] : []),
        ]}
      />
      <Card title="Devices">
        <DataList
          rows={rows.slice((page - 1) * per, page * per)}
          columns={columns}
          getId={(d) => d.id}
          // Fleet keeps no page for a canceled run.
          onRowClick={(d) =>
            d.script_execution_id && d.script_status !== 'canceled'
              ? navigate({ to: '/script-runs/$executionId', params: { executionId: d.script_execution_id }, search: { name: batch.script_name } })
              : navigate({ to: '/devices/$id', params: { id: String(d.id) } })
          }
          emptyTitle="None of these devices is in Fleet any more"
          pagination={rows.length > PAGE_SIZES[0] ? { page, perPage: per, total: rows.length, onPageChange: setPage, onPerPageChange: (n) => { setPer(n); setPage(1) } } : undefined}
        />
      </Card>
    </div>
  )
}
