import GenericFormPage from '../components/GenericFormPage'
import NewItemPage from '../components/NewItemPage'
import { FormError, type FieldDef, type FormValues } from '../utils/fields'

// Fleet keeps a script as a file: its name's ending says where it runs (.sh on macOS, .ps1 on Windows).
const fields: FieldDef[] = [
  { name: 'name', label: 'Name', input: 'text', required: true, maxLength: 255, placeholder: 'restart-print-spooler.ps1' },
  {
    name: 'script', label: 'Script', input: 'code', required: true, placeholder: '#!/bin/sh\n\necho "Hello"',
    help: 'Its output is kept in Fleet, so never put passwords in it.',
  },
]

// TODO: POST /api/latest/fleet/scripts (multipart: the text as a file named `name`).
async function createScript(values: FormValues) {
  if (!/\.(sh|ps1)$/i.test(values.name)) throw new FormError('Check the fields marked in red.', { name: 'The name must end in .sh or .ps1.' })
  throw new FormError('Saving is not connected to Fleet yet.')
}

export default function NewScriptPage() {
  return (
    <NewItemPage parent={{ label: 'Scripts', to: '/scripts' }} title="New script">
      <GenericFormPage fields={fields} onSave={createScript} fallbackURL="/scripts" />
    </NewItemPage>
  )
}
