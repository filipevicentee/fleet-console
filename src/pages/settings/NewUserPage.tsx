import GenericFormPage from '../../components/GenericFormPage'
import NewItemPage from '../../components/NewItemPage'
import type { FieldDef, FormValues } from '../../utils/fields'
import { notConnected } from '../placeholder'
import { check, passwordProblem, ROLE_OPTIONS } from './checks'

const person = (v: FormValues) => v.kind === 'person'
const needsPassword = (v: FormValues) => person(v) && v.account === 'add' && v.authentication === 'password'

// Fleet: Settings → Users → Add user (regular or API-only); Premium roles and fleets left out.
const fields: FieldDef[] = [
  {
    name: 'kind', label: 'Kind', input: 'segmented',
    options: [{ value: 'person', label: 'Person' }, { value: 'api', label: 'API-only' }],
  },
  {
    name: 'account', label: 'Account', input: 'segmented', showIf: person,
    options: [{ value: 'add', label: 'Create it now' }, { value: 'invite', label: 'Send an invitation' }],
  },
  { name: 'name', label: 'Full name', input: 'text', required: true, maxLength: 80 },
  { name: 'email', label: 'Email', input: 'email', required: true, showIf: person },
  {
    name: 'authentication', label: 'Sign-in', input: 'segmented', showIf: person,
    options: [{ value: 'sso', label: 'Single sign-on' }, { value: 'password', label: 'Password' }],
  },
  {
    name: 'password', label: 'Temporary password', input: 'password', required: true, showIf: needsPassword,
    help: '12–48 characters, with at least 1 number and 1 symbol.',
  },
  { name: 'global_role', label: 'Role', input: 'select', required: true, options: ROLE_OPTIONS },
]

// TODO: POST /api/latest/fleet/users/admin (create), /invites (invite) or /users/api_only (then show the API key once).
async function createUser(v: FormValues) {
  check(v, { password: passwordProblem })
  return notConnected()
}

export default function NewUserPage() {
  return (
    <NewItemPage parent={{ label: 'Users', to: '/settings/users' }} title="New user">
      <GenericFormPage
        fields={fields}
        initial={{ kind: 'person', account: 'add', authentication: 'sso', global_role: 'observer' }}
        onSave={createUser}
        fallbackURL="/settings/users"
      />
    </NewItemPage>
  )
}
