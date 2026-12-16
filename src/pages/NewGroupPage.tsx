import GenericFormPage from '../components/GenericFormPage'
import NewItemPage from '../components/NewItemPage'
import { groupFields } from './groupFields'
import { createGroup } from '../api/actions'

export default function NewGroupPage() {
  return (
    <NewItemPage parent={{ label: 'Groups', to: '/groups' }} title="New group">
      <GenericFormPage fields={groupFields} onSave={async (v) => void (await createGroup({ name: v.name, description: v.description }))} fallbackURL="/groups" />
    </NewItemPage>
  )
}
