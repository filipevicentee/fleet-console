import { getRouteApi } from '@tanstack/react-router'
import { useMe } from '../../api/auth'
import { useUser } from '../../api/fleet'
import { DetailState } from '../../components/Detail'
import GenericFormPage from '../../components/GenericFormPage'
import NewItemPage from '../../components/NewItemPage'
import { deleteUsers, saveUser } from '../../api/actions'
import { userEditFields } from '../settings/userFields'

const route = getRouteApi('/settings/users/$id/edit')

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
        onSave={(v) => saveUser(u.id, v as Parameters<typeof saveUser>[1], u.email)}
        // Fleet does not let you delete yourself.
        onDelete={me?.id === u.id ? undefined : () => deleteUsers([u.id])}
        fallbackURL="/settings/users"
        deleteMessage={`Delete ${u.name}? They can no longer sign in, and their API tokens stop working.`}
      />
    </NewItemPage>
  )
}
