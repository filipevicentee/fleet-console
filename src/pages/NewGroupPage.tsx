import GenericFormPage from '../components/GenericFormPage'
import NewItemPage from '../components/NewItemPage'
import { groupFields } from './groupFields'
import { notConnected } from './placeholder'

// TODO: POST /api/latest/fleet/custom/groups with { name, description }.
export default function NewGroupPage() {
  return (
    <NewItemPage parent={{ label: 'Groups', to: '/groups' }} title="New group">
      <GenericFormPage fields={groupFields} onSave={notConnected} fallbackURL="/groups" />
    </NewItemPage>
  )
}
