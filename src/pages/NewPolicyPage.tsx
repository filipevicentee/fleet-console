import GenericFormPage from '../components/GenericFormPage'
import NewItemPage from '../components/NewItemPage'
import PolicyTest from '../components/PolicyTest'
import { createPolicy, type PolicyValues } from '../api/actions'
import { useAutomation, useGroups } from '../api/fleet'
import { withOptions } from '../utils/fieldOptions'
import { groupOptions } from '../utils/groupChoice'
import { newPolicyDefaults, policyFields } from './policyFields'

// Fleet's policy, then our groups and "On failure".
export default function NewPolicyPage() {
  const groups = useGroups()
  const automation = useAutomation()
  const scripts = (platform: string) =>
    (automation.data?.scripts ?? []).filter((s) => s.platform === platform).map((s) => ({ value: s.value, label: s.builtin ? `${s.name} (built in)` : s.name }))
  const fields = withOptions(policyFields, {
    groups: groupOptions(groups.data),
    script_windows: scripts('windows'),
    script_macos: scripts('darwin'),
  })
  return (
    <NewItemPage parent={{ label: 'Policies', to: '/policies' }} title="New policy">
      <GenericFormPage
        fields={fields}
        initial={newPolicyDefaults}
        below={{ query: (v) => <PolicyTest query={v.query} platforms={v.platform} /> }}
        onSave={async (v) => void (await createPolicy(v as PolicyValues))}
        fallbackURL="/policies"
      />
    </NewItemPage>
  )
}
