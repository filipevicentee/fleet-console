import { useMemo, useState } from 'react'
import { useMutation } from '@tanstack/react-query'
import { getRouteApi } from '@tanstack/react-router'
import { Pencil, Play, Trash2 } from 'lucide-react'
import { deleteReports, runReport } from '../../api/actions'
import {
  platformLabel, useAllHosts, useGroupAssignments, useGroups, useLiveReportsOff, useReport, useReportAnswers, type Host, type Report, type ReportRun,
} from '../../api/fleet'
import { Button } from '../../components/Button'
import Card from '../../components/Card'
import DataList, { type ColumnDef } from '../../components/DataList'
import { CodeBlock, DetailHeader, DetailState } from '../../components/Detail'
import Dropdown from '../../components/Dropdown'
import ListControls from '../../components/ListControls'
import { answersCsv, type AnswerRow } from '../../exports/answers'
import { searched } from '../../utils/clientList'
import { saveCsv } from '../../utils/csv'
import { confirmAction, runAction, toastError } from '../../utils/feedback'
import { formatRelative } from '../../utils/format'
import { PAGE_SIZES } from '../../utils/pagination'

const route = getRouteApi('/reports/$id/')

const devices = (n: number) => (n === 1 ? '1 device' : `${n} devices`)

export default function ReportPage() {
  const { id } = route.useParams()
  const report = useReport(Number(id))
  if (!report.data) return <DetailState crumb={{ label: 'Reports', to: '/reports' }} query={report} noun="report" />
  return <Loaded key={id} report={report.data} />
}

function Loaded({ report: r }: { report: Report }) {
  const navigate = route.useNavigate()
  const params = { id: String(r.id) }
  const hosts = useAllHosts()
  const groups = useGroups()
  const assignments = useGroupAssignments()
  const off = useLiveReportsOff()
  const [picked, setPicked] = useState<(string | number)[]>([])

  // The devices the question is for: of its platforms, and in a picked group or picked by name. Nothing picked: all.
  const platforms = r.platform ? r.platform.split(',').map((p) => p.trim()) : null
  const fits = (h: Host) => !platforms || platforms.includes(h.platform)
  const isWanted = (h: Host) =>
    fits(h) && (picked.length === 0 || picked.includes(`host:${h.id}`) || picked.includes(`group:${assignments.data?.host_groups[String(h.id)]}`))
  const isOnline = (h: Host) => h.status === 'online'
  const fitting = (hosts.data ?? []).filter(fits)
  const wanted = fitting.filter(isWanted)
  const online = wanted.filter(isOnline)
  const offline = wanted.length - online.length

  const run = useMutation({
    mutationFn: async () => {
      // Who is online now, not when the page was opened.
      const fresh = await hosts.refetch()
      if (fresh.error) throw fresh.error
      const ids = (fresh.data ?? []).filter((h) => isWanted(h) && isOnline(h)).map((h) => h.id)
      if (!ids.length) throw new Error('None of these devices is online.')
      await runReport(r, ids)
    },
    onError: toastError,
  })
  const kept = useReportAnswers(r.id)
  // Not the answers to what the report asked before someone changed it.
  const answers = kept?.query === r.query ? kept : undefined
  const loadError = hosts.error ?? groups.error ?? assignments.error
  const ready = !hosts.isPending && !assignments.isPending && !groups.isPending
  const options = [
    ...(groups.data ?? []).map((g) => ({ value: `group:${g.id}`, label: `Group: ${g.name}` })),
    ...[...fitting].sort((a, b) => a.display_name.localeCompare(b.display_name)).map((h) => ({ value: `host:${h.id}`, label: h.display_name })),
  ]

  return (
    <div className="flex flex-col gap-4 p-6">
      <DetailHeader
        crumb={{ label: 'Reports', to: '/reports' }}
        title={r.name}
        subtitle={r.description}
        actions={
          <>
            <Button size="sm" variant="outlined" icon={<Pencil />} onClick={() => navigate({ to: '/reports/$id/edit', params })}>Edit</Button>
            <Button
              size="sm"
              variant="red-outlined"
              icon={<Trash2 />}
              onClick={() =>
                confirmAction({
                  title: `Delete "${r.name}"?`,
                  description: 'Only the saved question goes. Nothing changes on any device.',
                  confirmLabel: 'Delete',
                  run: async () => {
                    await deleteReports([r.id])
                    navigate({ to: '/reports' })
                  },
                  done: 'Report deleted.',
                })
              }
            >
              Delete
            </Button>
          </>
        }
      />

      <Card title="Ask now">
        <div className="flex flex-wrap items-center gap-3">
          <div className="w-72 max-w-full">
            <Dropdown multiple searchable placeholder="All devices" options={options} value={picked} onChange={(v) => setPicked(v as (string | number)[])} />
          </div>
          <Button size="sm" icon={<Play />} isLoading={run.isPending} disabled={off || !ready || !!loadError || wanted.length === 0} onClick={() => run.mutate()}>
            Run
          </Button>
          <span className="text-sm text-text-3" role="status">
            {off ? 'Live reports are off. An admin turns them on under Settings, Advanced.'
              : loadError ? `Could not load the devices and groups: ${loadError.message}`
              : !ready ? 'Loading the devices…'
              : run.isPending ? 'Asking the devices that are online. This takes up to 25 seconds.'
              : wanted.length === 0 ? `${picked.length ? 'What you picked' : 'Fleet'} has no ${platforms ? `${platforms.map(platformLabel).join(' or ')} ` : ''}device.`
              : online.length === 0 ? `Nobody to ask: ${wanted.length === 1 ? 'the device is' : `all ${wanted.length} devices are`} offline.`
              : `Asks ${devices(online.length)} that ${online.length === 1 ? 'is' : 'are'} online.${offline ? ` ${offline === 1 ? '1 offline device is' : `${offline} offline devices are`} left out.` : ''}`}
          </span>
        </div>
      </Card>

      {answers && !run.isPending && <Answers key={answers.at} report={r} given={answers} hosts={hosts.data ?? []} />}

      <Card title="Question">
        <CodeBlock text={r.query} />
      </Card>
    </div>
  )
}

// The rows' columns, in the order the question names them (Fleet gives them by letter).
function columnNames(rows: AnswerRow[], query: string) {
  const names = [...new Set(rows.flatMap((r) => Object.keys(r.row)))]
  const at = (name: string) => {
    const i = query.search(new RegExp(`\\b${name.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}\\b`, 'i'))
    return i < 0 ? Infinity : i
  }
  return names.sort((a, b) => (at(a) === at(b) ? a.localeCompare(b) : at(a) - at(b)))
}

function Answers({ report, given, hosts }: { report: Report; given: ReportRun; hosts: Host[] }) {
  const navigate = route.useNavigate()
  const [q, setQ] = useState('')
  const [page, setPage] = useState(1)
  const [per, setPer] = useState<number>(PAGE_SIZES[0])
  const [exporting, setExporting] = useState(false)

  const { rows, names, columns, failed, silent, empty } = useMemo(() => {
    const byId = new Map(hosts.map((h) => [h.id, h.display_name]))
    const nameOf = (id: number) => byId.get(id) ?? `Device ${id}`
    const answered = given.results.filter((a) => !a.error)
    const rows: AnswerRow[] = answered.flatMap((a) => (a.rows ?? []).map((row, i) => ({ key: `${a.host_id}-${i}`, host_id: a.host_id, device: nameOf(a.host_id), row })))
    rows.sort((a, b) => a.device.localeCompare(b.device))
    const names = columnNames(rows, report.query)
    const columns: ColumnDef<AnswerRow>[] = [
      { key: 'device', label: 'Device', width: 'minmax(160px, 1fr)' },
      ...names.map((name): ColumnDef<AnswerRow> => ({
        key: `row:${name}`, label: name, width: 'minmax(150px, 1fr)',
        render: (r) => (r.row[name] ? <span title={r.row[name]}>{r.row[name]}</span> : <span className="text-text-3">-</span>),
      })),
    ]
    return {
      rows, names, columns,
      failed: given.results.filter((a) => a.error).map((a) => ({ device: nameOf(a.host_id), error: a.error ?? '' })),
      silent: given.asked.filter((id) => !given.results.some((a) => a.host_id === id)).map(nameOf),
      empty: answered.filter((a) => !a.rows?.length).map((a) => nameOf(a.host_id)),
    }
  }, [report.query, given, hosts])

  const found = searched(rows, q, (r) => [r.device, ...Object.values(r.row)])
  const answered = given.results.length - failed.length
  const save = async () => {
    setExporting(true)
    await runAction(async () => saveCsv(`${report.name}.csv`, await answersCsv(rows, names)))
    setExporting(false)
  }
  const some = (names: string[]) => (names.length > 8 ? `${names.slice(0, 8).join(', ')} and ${names.length - 8} more` : names.join(', '))

  return (
    <Card
      title="Answers"
      controls={
        rows.length > 0 && (
          <ListControls
            search={q}
            placeholder="Search the answers"
            onSearchChange={(next) => {
              setQ(next)
              setPage(1)
            }}
            onExport={save}
            exporting={exporting}
          />
        )
      }
    >
      <div className="flex flex-col gap-1 text-sm text-text-3">
        <p>{answered} of {devices(given.asked.length)} answered {formatRelative(given.at)}, with {rows.length === 1 ? '1 row' : `${rows.length} rows`}.</p>
        {empty.length > 0 && <p>Answered with nothing to list: {some(empty)}.</p>}
        {silent.length > 0 && <p>No answer in time: {some(silent)}.</p>}
        {failed.slice(0, 5).map((f) => <p key={f.device} className="text-destructive">{f.device}: {f.error}</p>)}
        {failed.length > 5 && <p className="text-destructive">{failed.length - 5} more devices answered with an error.</p>}
      </div>
      {rows.length > 0 && (
        <DataList
          rows={found.slice((page - 1) * per, page * per)}
          columns={columns}
          getId={(r) => r.key}
          onRowClick={(r) => navigate({ to: '/devices/$id', params: { id: String(r.host_id) } })}
          emptyTitle="No rows match"
          emptyDescription={`Nothing matches "${q}".`}
          pagination={{ page, perPage: per, total: found.length, onPageChange: setPage, onPerPageChange: (n) => { setPer(n); setPage(1) } }}
        />
      )}
    </Card>
  )
}
