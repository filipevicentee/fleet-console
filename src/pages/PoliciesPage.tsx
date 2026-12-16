import { getRouteApi } from '@tanstack/react-router'
import { ExternalLink, Pencil, Trash2 } from 'lucide-react'
import type { ColumnDef } from '../components/DataList'
import ListPage from '../components/ListPage'
import type { ListSearch } from '../utils/listSearch'
import { todo } from './placeholder'

const route = getRouteApi('/policies/')

export type Policy = {
  id: number
  name: string
  platform: string[] // e.g. ["macOS", "Windows"]
  groups: string[]
  passing: number
  failing: number
  on_failure: 'check' | 'notify' | 'script'
}

const columns: ColumnDef<Policy>[] = [
  { key: 'name', label: 'Name', width: 'minmax(260px, 2.5fr)' },
  { key: 'platform', label: 'Platform', width: 'minmax(130px, 1fr)' },
  { key: 'groups', label: 'Groups', width: 'minmax(160px, 1.2fr)' },
  { key: 'passing', label: 'Passing', width: '100px' },
  {
    key: 'failing',
    label: 'Failing',
    width: '100px',
    render: (p) => <span className={p.failing > 0 ? 'text-destructive' : ''}>{p.failing}</span>,
    exportValue: (p) => p.failing,
  },
  {
    key: 'on_failure',
    label: 'On Failure',
    width: 'minmax(130px, 1fr)',
    badge: {
      check: { label: 'Check only', color: 'gray' },
      notify: { label: 'Notify', color: 'yellow' },
      script: { label: 'Run a script', color: 'blue' },
    },
  },
]

export default function PoliciesPage() {
  const search = route.useSearch()
  const navigate = route.useNavigate()
  const setSearch = (patch: ListSearch) => navigate({ search: (prev) => ({ ...prev, ...patch }), replace: true })

  // TODO: load from Fleet's policies API, with our groups and "On failure" settings.
  const rows: Policy[] = []

  return (
    <ListPage
      title="Policies"
      add={{ label: 'Add Policy', onClick: () => navigate({ to: '/policies/new' }) }}
      exportName="policies.csv"
      search={search}
      setSearch={setSearch}
      columns={columns}
      rows={rows}
      total={0}
      noun="policies"
      emptyHint="Policies you add show here."
      rowActions={() => [
        { label: 'Open', icon: ExternalLink, onSelect: todo },
        { label: 'Edit', icon: Pencil, onSelect: todo },
        { label: 'Delete', icon: Trash2, destructive: true, onSelect: todo },
      ]}
      bulkActions={() => [{ label: 'Delete', icon: Trash2, destructive: true, onSelect: todo }]}
    />
  )
}
