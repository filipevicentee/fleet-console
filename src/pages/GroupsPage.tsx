import { getRouteApi } from '@tanstack/react-router'
import { Trash2 } from 'lucide-react'
import type { ColumnDef } from '../components/DataList'
import ListPage from '../components/ListPage'
import type { ListSearch } from '../utils/listSearch'
import { canEdit, useMe } from '../api/auth'
import { askDeleteGroups, groupSearchText, useGroupActions, useGroupList, type GroupRow } from '../lists/groups'
import { clientList } from '../utils/clientList'

const route = getRouteApi('/groups/')

const columns: ColumnDef<GroupRow>[] = [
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
  const editable = canEdit(useMe().data)

  const { all, loading, error } = useGroupList()
  const rowActions = useGroupActions()
  const { rows, total, matching } = clientList(all, search, groupSearchText)

  return (
    <ListPage
      title="Groups"
      add={editable ? { label: 'Add Group', onClick: () => navigate({ to: '/groups/new' }) } : undefined}
      selectable={editable}
      exportAs={{ name: 'groups.csv', rows: matching }}
      search={search}
      setSearch={setSearch}
      searchHint="Search by name"
      columns={columns}
      rows={rows}
      total={total}
      loading={loading}
      error={error}
      noun="groups"
      emptyHint="Groups you add show here."
      onRowClick={(r) => navigate({ to: '/groups/$id', params: { id: String(r.id) } })}
      rowActions={rowActions}
      bulkActions={editable ? (sel) => [{ label: 'Delete', icon: Trash2, destructive: true, onSelect: () => askDeleteGroups(sel) }] : undefined}
    />
  )
}
