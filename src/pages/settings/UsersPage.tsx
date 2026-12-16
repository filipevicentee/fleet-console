import { getRouteApi } from '@tanstack/react-router'
import { KeyRound, LogOut, Pencil, Trash2 } from 'lucide-react'
import type { ColumnDef } from '../../components/DataList'
import ListPage from '../../components/ListPage'
import type { ListSearch } from '../../utils/listSearch'
import { todo } from '../placeholder'

const route = getRouteApi('/settings/users/')

export type FleetUser = {
  id: number
  name: string
  email: string | null // none for API-only users
  global_role: 'admin' | 'maintainer' | 'observer'
  status: 'active' | 'inactive' | 'invite_pending'
  api_only: boolean
  sso_enabled: boolean
}

const columns: ColumnDef<FleetUser>[] = [
  {
    key: 'name', label: 'Name', width: 'minmax(200px, 1.5fr)',
    render: (u) => (
      <span className="flex items-center gap-2">
        <span className="truncate">{u.name}</span>
        {u.api_only && <span className="shrink-0 rounded border border-border px-1.5 text-xs text-text-3">API</span>}
      </span>
    ),
    exportValue: (u) => u.name,
  },
  {
    key: 'global_role', label: 'Role', width: '140px',
    badge: { admin: { label: 'Admin', color: 'blue' }, maintainer: { label: 'Maintainer', color: 'gray' }, observer: { label: 'Observer', color: 'gray' } },
  },
  {
    key: 'status', label: 'Status', width: '150px',
    badge: { active: { label: 'Active', color: 'green' }, inactive: { label: 'Inactive', color: 'gray' }, invite_pending: { label: 'Invite pending', color: 'yellow' } },
  },
  { key: 'email', label: 'Email', width: 'minmax(220px, 1.5fr)' },
]

export default function UsersPage() {
  const search = route.useSearch()
  const navigate = route.useNavigate()
  const setSearch = (patch: ListSearch) => navigate({ search: (prev) => ({ ...prev, ...patch }), replace: true })

  // TODO: GET /api/latest/fleet/users and /invites (searched together by name or email).
  const rows: FleetUser[] = []

  return (
    <ListPage
      title="Users"
      parent={{ label: 'Settings', to: '/settings' }}
      add={{ label: 'Add User', onClick: () => navigate({ to: '/settings/users/new' }) }}
      exportName="users.csv"
      search={search}
      setSearch={setSearch}
      columns={columns}
      rows={rows}
      total={0}
      noun="users"
      emptyHint="People and API-only users you add show here."
      rowActions={(u) => [
        { label: 'Edit', icon: Pencil, onSelect: todo },
        { label: 'Require password reset', icon: KeyRound, onSelect: todo, disabled: u.sso_enabled || u.api_only || u.status === 'invite_pending' },
        { label: 'Sign out everywhere', icon: LogOut, onSelect: todo, disabled: u.status === 'invite_pending' },
        { label: 'Delete', icon: Trash2, destructive: true, onSelect: todo },
      ]}
      bulkActions={() => [{ label: 'Delete', icon: Trash2, destructive: true, onSelect: todo }]}
    />
  )
}
