import { useMemo, useState } from 'react'
import { getRouteApi } from '@tanstack/react-router'
import { ExternalLink } from 'lucide-react'
import { useLogs, type LogEntry } from '../../api/fleet'
import type { ColumnDef } from '../../components/DataList'
import ListPage from '../../components/ListPage'
import { ModalPresence } from '../../components/Modal'
import { clientList } from '../../utils/clientList'
import { LAST_OPTIONS, matchesTime, type FilterField, type Matchers } from '../../utils/filters'
import type { ListSearch } from '../../utils/listSearch'
import { AREAS, areaOf, devicesOf, FLEET_ITSELF, logSearchText, whatOf, whoKey, whoOf } from './logEntries'
import LogEntryDialog from './LogEntryDialog'

const route = getRouteApi('/logs')

const columns: ColumnDef<LogEntry>[] = [
  { key: 'created_at', label: 'When', width: '130px', format: 'relative' },
  { key: 'who', label: 'Who', width: 'minmax(150px, 1fr)', render: (e) => whoOf(e) || <span className="text-text-3">-</span>, exportValue: (e) => whoOf(e) },
  { key: 'what', label: 'What', width: 'minmax(300px, 3fr)', render: (e) => <span title={whatOf(e)}>{whatOf(e)}</span>, exportValue: whatOf },
  {
    key: 'device', label: 'Device', width: 'minmax(150px, 1fr)',
    render: (e) => (devicesOf(e).length ? <span title={devicesOf(e).join(', ')}>{devicesOf(e).join(', ')}</span> : <span className="text-text-3">-</span>),
    exportValue: (e) => devicesOf(e).join(', '),
  },
]

const matchers: Matchers<LogEntry> = {
  type: (e, v) => areaOf(e) === v,
  who: (e, v) => whoKey(e) === v,
  time: (e, v) => matchesTime(e.created_at, v),
}

// Everyone who did something in the log. Two people of the same name are told apart by their email.
function peopleOf(all: LogEntry[]) {
  const names = new Map(all.filter((e) => whoKey(e) && !e.fleet_initiated).map((e) => [whoKey(e), whoOf(e)]))
  const count = (name: string) => [...names.values()].filter((n) => n === name).length
  return [
    ...[...names].map(([value, name]) => ({ value, label: count(name) > 1 ? `${name} (${value})` : name })).sort((a, b) => a.label.localeCompare(b.label)),
    ...(all.some((e) => e.fleet_initiated) ? [{ value: FLEET_ITSELF, label: 'Fleet itself' }] : []),
  ]
}

export default function LogsPage() {
  const search = route.useSearch()
  const navigate = route.useNavigate()
  const setSearch = (patch: ListSearch) => navigate({ search: (prev) => ({ ...prev, ...patch }), replace: true })
  const logs = useLogs()
  const [shown, setShown] = useState<LogEntry | null>(null)

  const filterFields: FilterField[] = useMemo(
    () => [
      { id: 'type', label: 'Type', options: Object.entries(AREAS).map(([value, label]) => ({ value, label })) },
      { id: 'who', label: 'Who', options: peopleOf(logs.data ?? []) },
      { id: 'time', label: 'Time', single: true, options: LAST_OPTIONS },
    ],
    [logs.data],
  )
  const { rows, total, matching } = clientList(logs.data ?? [], search, logSearchText, matchers)

  return (
    <>
      <ListPage
        title="Logs"
        selectable={false}
        exportAs={{ name: 'logs.csv', rows: matching }}
        search={search}
        setSearch={setSearch}
        searchHint="Person, device or action"
        filterFields={filterFields}
        columns={columns}
        rows={rows}
        total={total}
        loading={logs.isPending}
        error={logs.error}
        noun="entries"
        emptyHint="What people do in Fleet shows here."
        onRowClick={setShown}
        rowActions={(e) => [{ label: 'Open', icon: ExternalLink, onSelect: () => setShown(e) }]}
      />
      <ModalPresence>{shown && <LogEntryDialog entry={shown} onClose={() => setShown(null)} />}</ModalPresence>
    </>
  )
}
