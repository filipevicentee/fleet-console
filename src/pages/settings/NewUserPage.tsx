import GenericFormPage from '../../components/GenericFormPage'
import NewItemPage from '../../components/NewItemPage'
import type { FormValues } from '../../utils/fields'
import { notConnected } from '../placeholder'
import { check, passwordProblem } from './checks'
import { userFields } from './userFields'

// TODO: POST /api/latest/fleet/users/admin (create), /invites (invite) or /users/api_only (then show the API key once).
async function createUser(v: FormValues) {
  check(v, { password: passwordProblem })
  return notConnected()
}

export default function NewUserPage() {
  return (
    <NewItemPage parent={{ label: 'Users', to: '/settings/users' }} title="New user">
      <GenericFormPage
        fields={userFields}
        initial={{ kind: 'person', account: 'add', authentication: 'sso', global_role: 'observer' }}
        onSave={createUser}
        fallbackURL="/settings/users"
      />
    </NewItemPage>
  )
}
