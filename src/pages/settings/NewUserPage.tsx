import GenericFormPage from '../../components/GenericFormPage'
import NewItemPage from '../../components/NewItemPage'
import type { FormValues } from '../../utils/fields'
import { createUser } from '../../api/actions'
import { showSecret } from '../../utils/feedback'
import { check, passwordProblem } from './checks'
import { userFields } from './userFields'

async function save(v: FormValues) {
  check(v, { password: passwordProblem })
  const token = await createUser(v as Parameters<typeof createUser>[0])
  if (token) showSecret({ title: 'API key', text: token, note: `${v.name} signs in to Fleet's API with this key. Fleet shows it only now: copy it to the password manager.` })
}

export default function NewUserPage() {
  return (
    <NewItemPage parent={{ label: 'Users', to: '/settings/users' }} title="New user">
      <GenericFormPage
        fields={userFields}
        initial={{ kind: 'person', account: 'add', authentication: 'sso', global_role: 'observer' }}
        onSave={save}
        fallbackURL="/settings/users"
      />
    </NewItemPage>
  )
}
