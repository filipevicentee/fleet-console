import { useState } from 'react'
import GenericFormPage from '../../components/GenericFormPage'
import NewItemPage from '../../components/NewItemPage'
import type { FieldDef, FormValues } from '../../utils/fields'
import { addEnrollSecret } from '../../api/actions'
import { useGroups } from '../../api/fleet'
import { withOptions } from '../../utils/fieldOptions'
import { check, randomSecret } from './checks'

const fields: FieldDef[] = [
  { name: 'secret', label: 'Secret', input: 'text', required: true, help: 'At least 32 characters.' },
  { name: 'group', label: 'Puts devices in', input: 'select', options: [], placeholder: 'No group' },
]

async function save(v: FormValues) {
  check(v, { secret: (s) => (String(s ?? '').trim().length < 32 ? 'Must contain at least 32 characters.' : null) })
  await addEnrollSecret(String(v.secret).trim(), v.group ? Number(v.group) : null)
}

export default function NewEnrollSecretPage() {
  const [secret] = useState(() => randomSecret())
  const groups = useGroups()
  return (
    <NewItemPage parent={[{ label: 'Settings', to: '/settings' }, { label: 'Enroll', to: '/settings/enroll-secrets' }]} title="New enroll secret">
      <GenericFormPage fields={withOptions(fields, { group: (groups.data ?? []).map((g) => ({ value: g.id, label: g.name })) })} initial={{ secret }} onSave={save} fallbackURL="/settings/enroll-secrets" />
    </NewItemPage>
  )
}
