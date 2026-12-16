import GenericFormPage from '../components/GenericFormPage'
import NewItemPage from '../components/NewItemPage'
import type { FormValues } from '../utils/fields'
import { createScript } from '../api/actions'
import { checkScriptName, scriptFields } from './scriptFields'

async function save(values: FormValues) {
  checkScriptName(values)
  await createScript(values.name.trim(), values.script)
}

export default function NewScriptPage() {
  return (
    <NewItemPage parent={{ label: 'Scripts', to: '/scripts' }} title="New script">
      <GenericFormPage fields={scriptFields} onSave={save} fallbackURL="/scripts" />
    </NewItemPage>
  )
}
