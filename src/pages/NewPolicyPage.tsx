import GenericFormPage from '../components/GenericFormPage'
import NewItemPage from '../components/NewItemPage'
import { notConnected } from './placeholder'
import { useAutomation, useGroups } from '../api/fleet'
import { withOptions } from '../utils/fieldOptions'
import { newPolicyDefaults, policyFields } from './policyFields'

// TODO: POST /api/latest/fleet/policies with { name, query, description, resolution, platform: platform.join(',') },
// then our groups and "On failure" calls with the new policy's id.
export default function NewPolicyPage() {
  const groups = useGroups()
  const automation = useAutomation()
  const scripts = (platform: string) =>
    (automation.data?.scripts ?? []).filter((s) => s.platform === platform).map((s) => ({ value: s.value, label: s.builtin ? `${s.name} (built in)` : s.name }))
  const fields = withOptions(policyFields, {
    groups: (groups.data ?? []).map((g) => ({ value: g.id, label: g.name })),
    script_windows: scripts('windows'),
    script_macos: scripts('darwin'),
  })
  return (
    <NewItemPage parent={{ label: 'Policies', to: '/policies' }} title="New policy">
      <GenericFormPage fields={fields} initial={newPolicyDefaults} onSave={notConnected} fallbackURL="/policies" />
    </NewItemPage>
  )
}
