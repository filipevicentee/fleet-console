import { getRouteApi } from '@tanstack/react-router'
import { useAutomation, useBuiltinPolicyIds, useGroupAssignments, useGroups, usePolicy } from '../../api/fleet'
import { DetailState } from '../../components/Detail'
import GenericFormPage from '../../components/GenericFormPage'
import NewItemPage from '../../components/NewItemPage'
import { withOptions } from '../../utils/fieldOptions'
import { newPolicyDefaults, policyFields } from '../policyFields'
import { notConnected } from '../placeholder'

const route = getRouteApi('/policies/$id/edit')

// What our fork lets change on a built-in policy: who gets it and what happens on failure.
const BUILTIN_EDITABLE = ['groups', 'on_failure', 'script_windows', 'script_macos', 'attempts', 'wait_minutes', 'then']

// TODO: PATCH /policies/{id} {name, query, description, resolution, platform}, PUT /custom/groups/{g}/policies for
// each group that gains or loses it, PUT /custom/automation/policies/{id}; delete: POST /policies/delete {ids}.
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
  const isBuiltin = builtin.data!.includes(p.id)
  const a = automation.data!.policies[String(p.id)]
  const scripts = (platform: string) =>
    automation.data!.scripts.filter((s) => s.platform === platform).map((s) => ({ value: s.value, label: s.builtin ? `${s.name} (built in)` : s.name }))
  // The rest stay in the form unseen: the script choices depend on the platforms.
  const fields = withOptions(isBuiltin ? policyFields.map((f) => (BUILTIN_EDITABLE.includes(f.name) ? f : { ...f, hidden: true })) : policyFields, {
    groups: (groups.data ?? []).map((g) => ({ value: g.id, label: g.name })),
    script_windows: scripts('windows'),
    script_macos: scripts('darwin'),
  })
  const platform = p.platform ? p.platform.split(',').map((x) => x.trim()) : newPolicyDefaults.platform

  return (
    <NewItemPage
      parent={[crumb, { label: p.name, to: '/policies/$id', params: { id } }]}
      title="Edit policy"
      description={isBuiltin ? 'A built-in policy: its name and query stay as they are. Turn it off under Built-in policies.' : undefined}
    >
      <GenericFormPage
        fields={fields}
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
        onSave={notConnected}
        onDelete={isBuiltin ? undefined : notConnected}
        deleteMessage={`Delete the policy "${p.name}"? Its results on every device go with it.`}
      />
    </NewItemPage>
  )
}
