import GenericFormPage from '../components/GenericFormPage'
import NewItemPage from '../components/NewItemPage'
import { FormError, type FormValues } from '../utils/fields'
import { checkScriptName, scriptFields } from './scriptFields'

// TODO: POST /api/latest/fleet/scripts (multipart: the text as a file named `name`).
async function createScript(values: FormValues) {
  checkScriptName(values)
  throw new FormError('Saving is not connected to Fleet yet.')
}

export default function NewScriptPage() {
  return (
    <NewItemPage parent={{ label: 'Scripts', to: '/scripts' }} title="New script">
      <GenericFormPage fields={scriptFields} onSave={createScript} fallbackURL="/scripts" />
    </NewItemPage>
  )
}
