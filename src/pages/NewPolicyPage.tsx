import GenericFormPage from '../components/GenericFormPage'
import NewItemPage from '../components/NewItemPage'
import { notConnected } from './placeholder'
import { newPolicyDefaults, policyFields } from './policyFields'

// TODO: POST /api/latest/fleet/policies with { name, query, description, resolution, platform: platform.join(',') },
// then our groups and "On failure" calls with the new policy's id.
export default function NewPolicyPage() {
  return (
    <NewItemPage parent={{ label: 'Policies', to: '/policies' }} title="New policy">
      <GenericFormPage fields={policyFields} initial={newPolicyDefaults} onSave={notConnected} fallbackURL="/policies" />
    </NewItemPage>
  )
}
