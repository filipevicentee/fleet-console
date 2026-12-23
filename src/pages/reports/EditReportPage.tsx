import { getRouteApi } from '@tanstack/react-router'
import { deleteReports, saveReport, type ReportValues } from '../../api/actions'
import { useReport } from '../../api/fleet'
import { DetailState } from '../../components/Detail'
import GenericFormPage from '../../components/GenericFormPage'
import NewItemPage from '../../components/NewItemPage'
import { reportFields } from './reportFields'

const route = getRouteApi('/reports/$id/edit')

export default function EditReportPage() {
  const { id } = route.useParams()
  const navigate = route.useNavigate()
  const report = useReport(Number(id))
  const crumb = { label: 'Reports', to: '/reports' as const }
  if (!report.data) return <DetailState crumb={crumb} query={report} noun="report" />

  const r = report.data
  return (
    <NewItemPage parent={[crumb, { label: r.name, to: '/reports/$id', params: { id } }]} title="Edit report">
      <GenericFormPage
        fields={reportFields}
        initial={{ id: r.id, name: r.name, description: r.description, query: r.query, platform: r.platform ? r.platform.split(',').map((p) => p.trim()) : ['darwin', 'windows'] }}
        onSave={async (v) => {
          await saveReport(r.id, v as ReportValues)
          await navigate({ to: '/reports/$id', params: { id } })
        }}
        onDelete={() => deleteReports([r.id])}
        fallbackURL="/reports"
        deleteMessage={`Delete the report "${r.name}"? Only the saved question goes; nothing changes on any device.`}
      />
    </NewItemPage>
  )
}
