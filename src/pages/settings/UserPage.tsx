import { getRouteApi } from '@tanstack/react-router'
import { KeyRound, LogOut, Pencil, Trash2 } from 'lucide-react'
import { isAdmin, useMe } from '../../api/auth'
import { useUser } from '../../api/fleet'
import Badge from '../../components/Badge'
import { Button } from '../../components/Button'
import { DetailHeader, DetailState, Facts } from '../../components/Detail'
import { formatDateTime } from '../../utils/format'
import { deleteUsers, requirePasswordReset, signOutEverywhere } from '../../api/actions'
import { confirmAction } from '../../utils/feedback'

const route = getRouteApi('/settings/users/$id/')

const ROLES: Record<string, string> = { admin: 'Admin', maintainer: 'Maintainer', observer: 'Observer', observer_plus: 'Observer+' }

export default function UserPage() {
  const { id } = route.useParams()
  const { data: me } = useMe()
  const navigate = route.useNavigate()
  const user = useUser(Number(id))
  const crumb = [{ label: 'Settings', to: '/settings' as const }, { label: 'Users', to: '/settings/users' as const }]
  if (!user.data) return <DetailState crumb={crumb} query={user} noun="user" />

  const u = user.data
  const signIn = u.api_only ? 'API only' : u.sso_enabled ? 'Single sign-on' : 'Email and password'

  return (
    <div className="flex flex-col gap-4 p-6">
      {/* TODO: the buttons are connected in the next round. */}
      <DetailHeader
        crumb={crumb}
        title={u.name}
        badges={
          <>
            <Badge color={u.global_role === 'admin' ? 'blue' : 'gray'}>{ROLES[u.global_role ?? ''] ?? 'No role'}</Badge>
            {u.api_only && <Badge>API</Badge>}
          </>
        }
        subtitle={u.api_only ? undefined : u.email}
        actions={
          isAdmin(me) && (
            <>
              <Button size="sm" variant="outlined" icon={<Pencil />} onClick={() => navigate({ to: '/settings/users/$id/edit', params: { id } })}>Edit</Button>
              {!u.sso_enabled && !u.api_only && <Button size="sm" variant="outlined" icon={<KeyRound />} onClick={() => confirmAction({ title: `Require a new password from ${u.name}?`, description: 'They are signed out and must pick a new password at their next sign-in.', confirmLabel: 'Require', run: () => requirePasswordReset(u.id), done: 'Password reset required.' })}>Require password reset</Button>}
              <Button size="sm" variant="outlined" icon={<LogOut />} onClick={() => confirmAction({ title: `Sign ${u.name} out everywhere?`, description: u.api_only ? 'Its API key stops working: anything using it must get a new one.' : 'Every session of theirs ends.', confirmLabel: 'Sign out', run: () => signOutEverywhere(u.id), done: 'Signed out everywhere.' })}>Sign out everywhere</Button>
              {me?.id !== u.id && <Button size="sm" variant="red-outlined" icon={<Trash2 />} onClick={() => confirmAction({ title: `Delete ${u.name}?`, description: 'They can no longer sign in to Fleet.', confirmLabel: 'Delete', run: async () => { await deleteUsers([u.id]); navigate({ to: '/settings/users' }) }, done: 'User deleted.' })}>Delete</Button>}
            </>
          )
        }
      />
      <Facts
        items={[
          ['Role', ROLES[u.global_role ?? ''] ?? 'No role'],
          ['Email', u.api_only ? '' : u.email],
          ['Signs in with', signIn],
          ['Two-step sign-in', u.api_only || u.sso_enabled ? '' : u.mfa_enabled ? 'On' : 'Off'],
          ['Must reset password', u.force_password_reset ? 'Yes' : 'No'],
          ['Added', formatDateTime(u.created_at)],
        ]}
      />
    </div>
  )
}
