import { getRouteApi } from '@tanstack/react-router'
import { useAutomation, useBuiltinPolicyIds, useGroupAssignments, useGroups, usePolicy } from '../../api/fleet'
import { DetailState } from '../../components/Detail'
import GenericFormPage from '../../components/GenericFormPage'
import NewItemPage from '../../components/NewItemPage'
import PolicyTest from '../../components/PolicyTest'
import { withOptions } from '../../utils/fieldOptions'
import { groupOptions } from '../../utils/groupChoice'
import { newPolicyDefaults, policyFields } from '../policyFields'
import { deletePolicies, saveBuiltinPolicy, savePolicy, type PolicyValues } from '../../api/actions'

const route = getRouteApi('/policies/$id/edit')

const BUILTIN_EDITABLE = new Set(['groups', 'on_failure', 'script_windows', 'script_macos', 'attempts', 'wait_minutes', 'then'])

export default function EditPolicyPage() {
  const { id } = route.useParams()
  const policy = usePolicy(Number(id))
  const groups = useGroups()
  const assignments = useGroupAssignments()
  const automation = useAutomation()
  const builtin = useBuiltinPolicyIds()
  const crumb = { label: 'Policies', to: '/policies' as const }
  const waiting = [policy, assignments, automation, builtin].find((q) => !q.data)
  if (waiting) return <DetailState crumb={crumb} query={waiting} noun="policy" />

  const p = policy.data!
  const a = automation.data!.policies[String(p.id)]
  const scripts = (platform: string) =>
    automation.data!.scripts.filter((s) => s.platform === platform).map((s) => ({ value: s.value, label: s.builtin ? `${s.name} (built in)` : s.name }))
  // The rest stay in the form unseen: the script choices depend on the platforms.
  const fields = withOptions(policyFields, {
    groups: groupOptions(groups.data),
    script_windows: scripts('windows'),
    script_macos: scripts('darwin'),
  })
  const platform = p.platform ? p.platform.split(',').map((x) => x.trim()) : newPolicyDefaults.platform
  const isBuiltin = builtin.data!.includes(p.id)
  // A built-in policy keeps what its set made (name, query, platforms): only groups and "On failure" are edited.
  // Its platforms stay in the form unseen: they decide which script choices show.
  const shown = isBuiltin
    ? fields.filter((f) => BUILTIN_EDITABLE.has(f.name)).concat({ ...fields.find((f) => f.name === 'platform')!, hidden: true })
    : fields

  return (
    <NewItemPage
      parent={[crumb, { label: p.name, to: '/policies/$id', params: { id } }]}
      title={isBuiltin ? 'Edit built-in policy' : 'Edit policy'}
    >
      <GenericFormPage
        fields={shown}
        initial={{
          id: p.id,
          query: p.query,
          name: p.name,
          description: p.description,
          resolution: p.resolution ?? '',
          platform,
          groups: assignments.data!.policy_groups[String(p.id)] ?? [],
          on_failure: a?.action ?? 'check',
          script_windows: a?.script_windows ?? '',
          script_macos: a?.script_macos ?? '',
          attempts: a?.attempts ?? newPolicyDefaults.attempts,
          wait_minutes: a?.wait_minutes ?? newPolicyDefaults.wait_minutes,
          then: a?.when_exhausted ?? newPolicyDefaults.then,
        }}
        below={{ query: (v) => <PolicyTest query={v.query} platforms={v.platform} /> }}
        onSave={(v) => (isBuiltin ? saveBuiltinPolicy : savePolicy)(p.id, v as PolicyValues, a?.paused ?? false)}
        onDelete={isBuiltin ? undefined : () => deletePolicies([p.id])}
        fallbackURL="/policies"
        deleteMessage={`Delete the policy "${p.name}"? Its results on every device go with it.`}
      />
    </NewItemPage>
  )
}
