import { getRouteApi } from '@tanstack/react-router'
import { ExternalLink, Pencil, Trash2 } from 'lucide-react'
import { deleteReports } from '../../api/actions'
import { platformLabel, useReports, type Report } from '../../api/fleet'
import type { ColumnDef } from '../../components/DataList'
import ListPage from '../../components/ListPage'
import { clientList } from '../../utils/clientList'
import { confirmAction } from '../../utils/feedback'
import type { ListSearch } from '../../utils/listSearch'

const route = getRouteApi('/reports/')

const platforms = (r: Report) => (r.platform ? r.platform.split(',').map((p) => platformLabel(p.trim())).join(', ') : 'All')

const columns: ColumnDef<Report>[] = [
  { key: 'name', label: 'Name', width: 'minmax(220px, 1.5fr)' },
  { key: 'description', label: 'Description', width: 'minmax(260px, 2.5fr)', render: (r) => <span className="text-text-3" title={r.description}>{r.description || '-'}</span>, exportValue: (r) => r.description },
  { key: 'platform', label: 'Platforms', width: 'minmax(130px, 1fr)', render: platforms, exportValue: platforms },
  { key: 'updated_at', label: 'Last Updated', width: 'minmax(130px, 1fr)', format: 'relative' },
]

function askDelete(rows: Report[]) {
  confirmAction({
    title: rows.length === 1 ? `Delete "${rows[0].name}"?` : `Delete ${rows.length} reports?`,
    description: 'Only the saved question goes. Nothing changes on any device.',
    confirmLabel: 'Delete',
    run: () => deleteReports(rows.map((r) => r.id)),
    done: rows.length === 1 ? 'Report deleted.' : 'Reports deleted.',
  })
}

export default function ReportsPage() {
  const search = route.useSearch()
  const navigate = route.useNavigate()
  const setSearch = (patch: ListSearch) => navigate({ search: (prev) => ({ ...prev, ...patch }), replace: true })
  const reports = useReports()
  const { rows, total, matching } = clientList(reports.data ?? [], search, (r) => [r.name, r.description])
  const open = (r: Report) => navigate({ to: '/reports/$id', params: { id: String(r.id) } })

  return (
    <ListPage
      title="Reports"
      description="Ask the devices that are online a question, and get the answers as a list within seconds."
      add={{ label: 'New Report', onClick: () => navigate({ to: '/reports/new' }) }}
      exportAs={{ name: 'reports.csv', rows: matching }}
      search={search}
      setSearch={setSearch}
      searchHint="Name or description"
      columns={columns}
      rows={rows}
      total={total}
      loading={reports.isPending}
      error={reports.error}
      noun="reports"
      emptyHint="New Report has ready-made questions to start from."
      onRowClick={open}
      rowActions={(r) => [
        { label: 'Open', icon: ExternalLink, onSelect: () => open(r) },
        { label: 'Edit', icon: Pencil, onSelect: () => navigate({ to: '/reports/$id/edit', params: { id: String(r.id) } }) },
        { label: 'Delete', icon: Trash2, destructive: true, onSelect: () => askDelete([r]) },
      ]}
      bulkActions={(sel) => [{ label: 'Delete', icon: Trash2, destructive: true, onSelect: () => askDelete(sel) }]}
    />
  )
}
