import { getRouteApi } from '@tanstack/react-router'
import { ExternalLink, Pencil, Trash2 } from 'lucide-react'
import type { ColumnDef } from '../components/DataList'
import ListPage from '../components/ListPage'
import type { ListSearch } from '../utils/listSearch'
import { useGroups } from '../api/fleet'
import { clientList } from '../utils/clientList'
import { todo } from './placeholder'

const route = getRouteApi('/groups/')

export type Group = {
  id: number
  name: string
  devices: number
  policies: number
  enroll_secret_linked: boolean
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
]

export default function GroupsPage() {
  const search = route.useSearch()
  const navigate = route.useNavigate()
  const setSearch = (patch: ListSearch) => navigate({ search: (prev) => ({ ...prev, ...patch }), replace: true })

  const groups = useGroups()
  const all: Group[] = (groups.data ?? []).map((g) => ({ id: g.id, name: g.name, devices: g.host_count, policies: g.policy_count, enroll_secret_linked: !!g.has_enroll_secret }))
  const { rows, total } = clientList(all, search, (g) => [g.name])

  return (
    <ListPage
      title="Groups"
      add={{ label: 'Add Group', onClick: () => navigate({ to: '/groups/new' }) }}
      exportName="groups.csv"
      search={search}
      setSearch={setSearch}
      columns={columns}
      rows={rows}
      total={total}
      loading={groups.isPending}
      error={groups.error}
      noun="groups"
      emptyHint="Groups you add show here."
      onRowClick={(r) => navigate({ to: '/groups/$id', params: { id: String(r.id) } })}
      rowActions={(r) => [
        { label: 'Open', icon: ExternalLink, onSelect: () => navigate({ to: '/groups/$id', params: { id: String(r.id) } }) },
        { label: 'Edit', icon: Pencil, onSelect: () => navigate({ to: '/groups/$id/edit', params: { id: String(r.id) } }) },
        { label: 'Delete', icon: Trash2, destructive: true, onSelect: todo },
      ]}
      bulkActions={() => [{ label: 'Delete', icon: Trash2, destructive: true, onSelect: todo }]}
    />
  )
}
