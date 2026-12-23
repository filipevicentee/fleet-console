import { useState } from 'react'
import { useNavigate } from '@tanstack/react-router'
import { createReport, type ReportValues } from '../../api/actions'
import Card from '../../components/Card'
import GenericFormPage from '../../components/GenericFormPage'
import NewItemPage from '../../components/NewItemPage'
import { EXAMPLES, reportFields } from './reportFields'

export default function NewReportPage() {
  const navigate = useNavigate()
  const [example, setExample] = useState<ReportValues | null>(null)
  return (
    <NewItemPage parent={{ label: 'Reports', to: '/reports' }} title="New report">
      <Card title="Start from a ready-made one">
        <div className="flex flex-wrap gap-2">
          {EXAMPLES.map((e) => (
            <button
              key={e.name}
              type="button"
              aria-pressed={example === e}
              title={e.description}
              onClick={() => setExample(e)}
              className={`cursor-pointer rounded-lg border px-3 py-1.5 text-sm transition ${example === e ? 'border-accent bg-active text-accent' : 'border-border text-text-3 hover:bg-hover hover:text-text-1'}`}
            >
              {e.name}
            </button>
          ))}
        </div>
      </Card>
      {/* Another example fills the form in anew. */}
      <GenericFormPage
        key={example?.name}
        fields={reportFields}
        initial={example ?? { platform: ['darwin', 'windows'] }}
        onSave={async (v) => {
          const id = await createReport(v as ReportValues)
          await navigate({ to: '/reports/$id', params: { id: String(id) }, replace: true })
        }}
      />
    </NewItemPage>
  )
}
