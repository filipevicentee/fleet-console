import { getRouteApi } from '@tanstack/react-router'
import { ExternalLink, Pencil, Trash2 } from 'lucide-react'
import type { ColumnDef } from '../components/DataList'
import ListPage from '../components/ListPage'
import type { ListSearch } from '../utils/listSearch'
import { todo } from './placeholder'

const route = getRouteApi('/groups/')

export type Group = {
  id: number
  name: string
  devices: number
  policies: number
  enroll_secret_linked: boolean
  created_at: string
}

const columns: ColumnDef<Group>[] = [
  { key: 'name', label: 'Name', width: 'minmax(220px, 2fr)' },
  { key: 'devices', label: 'Devices', width: '120px' },
  { key: 'policies', label: 'Policies', width: '120px' },
  {
    key: 'enroll_secret_linked',
    label: 'Enroll Secret',
    width: 'minmax(140px, 1fr)',
    render: (g) => (g.enroll_secret_linked ? 'Linked' : <span className="text-text-3">-</span>),
    exportValue: (g) => (g.enroll_secret_linked ? 'Linked' : ''),
  },
  { key: 'created_at', label: 'Created', width: 'minmax(150px, 1fr)', format: 'date' },
]

export default function GroupsPage() {
  const search = route.useSearch()
  const navigate = route.useNavigate()
  const setSearch = (patch: ListSearch) => navigate({ search: (prev) => ({ ...prev, ...patch }), replace: true })

  // TODO: load from our groups API.
  const rows: Group[] = []

  return (
    <ListPage
      title="Groups"
      add={{ label: 'Add Group', onClick: () => navigate({ to: '/groups/new' }) }}
      exportName="groups.csv"
      search={search}
      setSearch={setSearch}
      columns={columns}
      rows={rows}
      total={0}
      noun="groups"
      emptyHint="Groups you add show here."
      rowActions={() => [
        { label: 'Open', icon: ExternalLink, onSelect: todo },
        { label: 'Rename', icon: Pencil, onSelect: todo },
        { label: 'Delete', icon: Trash2, destructive: true, onSelect: todo },
      ]}
      bulkActions={() => [{ label: 'Delete', icon: Trash2, destructive: true, onSelect: todo }]}
    />
  )
}
