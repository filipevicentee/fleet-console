import { changeMyPassword, saveMyName } from '../api/actions'
import { useMe } from '../api/auth'
import { ApiError, forgetSession } from '../api/client'
import { Facts } from '../components/Detail'
import GenericFormPage from '../components/GenericFormPage'
import PageLoading from '../components/PageLoading'
import { FormError, type FieldDef, type FormValues } from '../utils/fields'
import { check, passwordProblem, ROLE_OPTIONS } from './settings/checks'

const nameFields: FieldDef[] = [{ name: 'name', label: 'Full name', input: 'text', required: true, maxLength: 80 }]

const passwordFields: FieldDef[] = [
  { name: 'old_password', label: 'Current password', input: 'password', required: true },
  { name: 'new_password', label: 'New password', input: 'password', required: true, help: '12–48 characters, with at least 1 number and 1 symbol.' },
  { name: 'repeat', label: 'Repeat the new password', input: 'password', required: true },
]

async function changePassword(v: FormValues) {
  check(v, { new_password: passwordProblem, repeat: (r, all) => (r === all.new_password ? null : 'The two passwords are not the same.') })
  try {
    await changeMyPassword(v.old_password, v.new_password)
  } catch (err) {
    if (!(err instanceof ApiError)) throw err
    const problems = { ...err.fields }
    if (problems.old_password) problems.old_password = 'This is not your current password.'
    if (/reuse/i.test(problems.new_password ?? '')) problems.new_password = 'Pick another password than the one you have.'
    throw Object.keys(problems).length ? new FormError('Check the fields marked in red.', problems) : err
  }
  // Fleet has ended every session of this person, this one too.
  forgetSession('new-password')
}

// The signed-in person's own account, from the menu under their initials.
export default function AccountPage() {
  const { data: me } = useMe()
  if (!me) return <PageLoading />
  return (
    <div className="flex flex-col gap-4 p-6">
      <h1 className="text-xl text-text-1">My account</h1>
      <Facts
        items={[
          ['Email', me.email],
          ['Role', ROLE_OPTIONS.find((r) => r.value === me.global_role)?.label ?? me.global_role],
          ['Signs in with', me.sso_enabled ? 'Single sign-on' : 'Email and password'],
        ]}
      />
      <GenericFormPage title="Name" fields={nameFields} initial={{ id: me.id, name: me.name }} onSave={(v) => saveMyName(me.id, v.name.trim())} />
      {!me.sso_enabled && (
        <div className="flex flex-col gap-2">
          <GenericFormPage title="Password" fields={passwordFields} onSave={changePassword} saveLabel="Change password" />
          <p className="text-sm text-text-3">Changing it signs you out everywhere, and a copied API key stops working. You then sign in with the new password.</p>
        </div>
      )}
    </div>
  )
}
