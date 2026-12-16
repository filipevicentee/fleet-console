import GenericFormPage from '../components/GenericFormPage'
import NewItemPage from '../components/NewItemPage'
import type { FieldDef } from '../utils/fields'
import { notConnected } from './placeholder'

// As in our fork's "Add group" dialog; policies, devices and the enroll secret are set on the group's own page.
const fields: FieldDef[] = [
  { name: 'name', label: 'Name', input: 'text', required: true, maxLength: 100, placeholder: 'Depot devices' },
  { name: 'description', label: 'Description', input: 'text', maxLength: 255 },
]

// TODO: POST /api/latest/fleet/custom/groups with { name, description }.
export default function NewGroupPage() {
  return (
    <NewItemPage parent={{ label: 'Groups', to: '/groups' }} title="New group">
      <GenericFormPage fields={fields} onSave={notConnected} fallbackURL="/groups" />
    </NewItemPage>
  )
}
