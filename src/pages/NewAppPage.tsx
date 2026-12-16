import GenericFormPage from '../components/GenericFormPage'
import NewItemPage from '../components/NewItemPage'
import { useGroups } from '../api/fleet'
import { withOptions } from '../utils/fieldOptions'
import { FormError, type FormValues } from '../utils/fields'
import { appFields, checkApp } from './appFields'

// TODO: POST /api/latest/fleet/custom/apps (multipart when there is a file).
async function createApp(values: FormValues) {
  checkApp(values)
  throw new FormError('Saving is not connected to Fleet yet.')
}

export default function NewAppPage() {
  const groups = useGroups()
  return (
    <NewItemPage parent={{ label: 'Apps', to: '/app-catalog' }} title="New app">
      <GenericFormPage fields={withOptions(appFields, { groups: (groups.data ?? []).map((g) => ({ value: g.id, label: g.name })) })} initial={{ all_groups: true }} onSave={createApp} fallbackURL="/app-catalog" />
    </NewItemPage>
  )
}
