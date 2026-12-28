import GenericFormPage from '../components/GenericFormPage'
import NewItemPage from '../components/NewItemPage'
import { useGroups } from '../api/fleet'
import { withOptions } from '../utils/fieldOptions'
import { groupOptions } from '../utils/groupChoice'
import type { FormValues } from '../utils/fields'
import { createApp } from '../api/actions'
import { appFields, appSettings, checkApp } from './appFields'

async function save(values: FormValues) {
  checkApp(values)
  await createApp(appSettings(values), values.file instanceof File ? values.file : null)
}

export default function NewAppPage() {
  const groups = useGroups()
  return (
    <NewItemPage parent={{ label: 'Apps', to: '/app-catalog' }} title="New app">
      <GenericFormPage fields={withOptions(appFields, { groups: groupOptions(groups.data) })} onSave={save} fallbackURL="/app-catalog" />
    </NewItemPage>
  )
}
