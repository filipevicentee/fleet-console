import { getRouteApi } from '@tanstack/react-router'
import { useMe } from '../../api/auth'
import { useUser } from '../../api/fleet'
import { DetailState } from '../../components/Detail'
import GenericFormPage from '../../components/GenericFormPage'
import NewItemPage from '../../components/NewItemPage'
import { notConnected } from '../placeholder'
import { userEditFields } from '../settings/userFields'

const route = getRouteApi('/settings/users/$id/edit')

// TODO: PATCH /users/{id} {name, email, sso_enabled, global_role}; delete: DELETE /users/{id}.
export default function EditUserPage() {
  const { id } = route.useParams()
  const { data: me } = useMe()
  const user = useUser(Number(id))
  const crumb = [{ label: 'Settings', to: '/settings' as const }, { label: 'Users', to: '/settings/users' as const }]
  if (!user.data) return <DetailState crumb={crumb} query={user} noun="user" />

  const u = user.data
  return (
    <NewItemPage parent={[...crumb, { label: u.name, to: '/settings/users/$id', params: { id } }]} title="Edit user">
      <GenericFormPage
        fields={userEditFields}
        initial={{
          id: u.id, kind: u.api_only ? 'api' : 'person', name: u.name, email: u.email,
          authentication: u.sso_enabled ? 'sso' : 'password',
          global_role: u.global_role === 'admin' || u.global_role === 'maintainer' ? u.global_role : 'observer',
        }}
        onSave={notConnected}
        // Fleet does not let you delete yourself.
        onDelete={me?.id === u.id ? undefined : notConnected}
        deleteMessage={`Delete ${u.name}? They can no longer sign in, and their API tokens stop working.`}
      />
    </NewItemPage>
  )
}
