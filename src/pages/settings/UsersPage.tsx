import { getRouteApi } from '@tanstack/react-router'
import { ExternalLink, KeyRound, LogOut, Pencil, Trash2 } from 'lucide-react'
import type { ColumnDef } from '../../components/DataList'
import ListPage from '../../components/ListPage'
import type { ListSearch } from '../../utils/listSearch'
import { useUsers } from '../../api/fleet'
import { clientList } from '../../utils/clientList'
import { useMe } from '../../api/auth'
import { deleteUsers, requirePasswordReset, signOutEverywhere } from '../../api/actions'
import { confirmAction } from '../../utils/feedback'

const route = getRouteApi('/settings/users/')

function askDelete(rows: FleetUser[]) {
  const invites = rows.every((u) => u.status === 'invite_pending')
  confirmAction({
    title: rows.length === 1 ? `Delete ${rows[0].name}?` : `Delete ${rows.length} users?`,
    description: invites ? 'The invite link stops working.' : 'They can no longer sign in to Fleet.',
    confirmLabel: 'Delete',
    run: () => deleteUsers(rows.map((u) => u.id)),
    done: rows.length === 1 ? 'Deleted.' : `${rows.length} deleted.`,
  })
}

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

  const users = useUsers()
  const { data: me } = useMe()
  const role = (r: string | null) => (r === 'admin' || r === 'maintainer' ? r : 'observer') as FleetUser['global_role']
  const all: FleetUser[] = [
    ...(users.data?.users ?? []).map((u) => ({ id: u.id, name: u.name, email: u.api_only ? null : u.email, global_role: role(u.global_role), status: 'active' as const, api_only: u.api_only, sso_enabled: u.sso_enabled })),
    ...(users.data?.invites ?? []).map((i) => ({ id: -i.id, name: i.name, email: i.email, global_role: role(i.global_role), status: 'invite_pending' as const, api_only: false, sso_enabled: i.sso_enabled })),
  ]
  const { rows, total, matching } = clientList(all, search, (u) => [u.name, u.email])

  return (
    <ListPage
      title="Users"
      parent={{ label: 'Settings', to: '/settings' }}
      add={{ label: 'Add User', onClick: () => navigate({ to: '/settings/users/new' }) }}
      exportAs={{ name: 'users.csv', rows: matching }}
      search={search}
      setSearch={setSearch}
      columns={columns}
      rows={rows}
      total={total}
      loading={users.isPending}
      error={users.error}
      noun="users"
      emptyHint="People and API-only users you add show here."
      onRowClick={(r) => { if (r.status !== 'invite_pending') navigate({ to: '/settings/users/$id', params: { id: String(r.id) } }) }}
      rowActions={(u) => [
        ...(u.status === 'invite_pending' ? [] : [{ label: 'Open', icon: ExternalLink, onSelect: () => navigate({ to: '/settings/users/$id', params: { id: String(u.id) } }) }]),
        { label: 'Edit', icon: Pencil, onSelect: () => navigate({ to: '/settings/users/$id/edit', params: { id: String(u.id) } }), disabled: u.status === 'invite_pending' },
        {
          label: 'Require password reset',
          icon: KeyRound,
          disabled: u.sso_enabled || u.api_only || u.status === 'invite_pending',
          onSelect: () =>
            confirmAction({ title: `Require a new password from ${u.name}?`, description: 'They are signed out and must pick a new password at their next sign-in.', confirmLabel: 'Require', run: () => requirePasswordReset(u.id), done: 'Password reset required.' }),
        },
        {
          label: 'Sign out everywhere',
          icon: LogOut,
          disabled: u.status === 'invite_pending',
          onSelect: () => confirmAction({ title: `Sign ${u.name} out everywhere?`, description: u.api_only ? 'Its API key stops working: anything using it must get a new one.' : 'Every session of theirs ends.', confirmLabel: 'Sign out', run: () => signOutEverywhere(u.id), done: 'Signed out everywhere.' }),
        },
        // Fleet does not let you delete yourself.
        ...(u.id === me?.id ? [] : [{ label: 'Delete', icon: Trash2, destructive: true, onSelect: () => askDelete([u]) }]),
      ]}
      bulkActions={(sel) => {
        const others = sel.filter((u) => u.id !== me?.id)
        return others.length ? [{ label: 'Delete', icon: Trash2, destructive: true, onSelect: () => askDelete(others) }] : []
      }}
    />
  )
}
