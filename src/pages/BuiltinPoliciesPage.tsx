import { Link } from '@tanstack/react-router'
import { setBuiltinSet } from '../api/actions'
import { platformLabel, useBuiltinSets, type BuiltinSet } from '../api/fleet'
import Badge from '../components/Badge'
import Card from '../components/Card'
import NewItemPage from '../components/NewItemPage'
import PageLoading from '../components/PageLoading'
import Toggle from '../components/Toggle'
import { confirmAction } from '../utils/feedback'
import { formatDateTime } from '../utils/format'

function ask(set: BuiltinSet, on: boolean) {
  const n = set.policies?.length ?? 0
  confirmAction({
    title: on ? `Turn on "${set.name}"?` : `Turn off "${set.name}"?`,
    description: on
      ? `Its ${n === 1 ? 'policy appears' : `${n} policies appear`} on the Policies page, apply to every device until you tick them in a group, and cannot be edited. A policy of the same name that exists already is taken over, with its results.`
      : `Its ${n === 1 ? 'policy is' : 'policies are'} deleted, with their results and their place in groups. Nothing is changed on devices.`,
    confirmLabel: on ? 'Turn on' : 'Turn off',
    run: () => setBuiltinSet(set.key, on),
    done: on ? `"${set.name}" is on.` : `"${set.name}" is off.`,
  })
}

// Our fork's built-in policies: fixed sets, each switched on and off as a whole. While a set is on, its
// policies are ordinary Fleet policies that nobody can edit or delete.
export default function BuiltinPoliciesPage() {
  const q = useBuiltinSets()
  const sets = q.data?.sets ?? []
  const canEdit = !!q.data?.can_edit

  if (q.isPending) return <PageLoading />

  return (
    <NewItemPage parent={{ label: 'Policies', to: '/policies' }} title="Built-in policies">
      {q.error ? (
        <span className="text-sm text-destructive">Could not load from Fleet: {q.error.message}</span>
      ) : (
        <div className="flex flex-col gap-4">
          {sets.map((set) => (
            <Card key={set.key} title={set.name} controls={
              canEdit ? <Toggle checked={set.enabled} onChange={(on) => ask(set, on)} label={set.enabled ? 'On' : 'Off'} /> : <Badge color={set.enabled ? 'green' : 'gray'}>{set.enabled ? 'On' : 'Off'}</Badge>
            }>
              <div className="flex flex-col gap-3">
                {set.description && <p className="text-sm text-text-2">{set.description}</p>}
                <ul className="flex flex-col divide-y divide-border rounded-lg border border-border">
                  {(set.policies ?? []).map((p) => (
                    <li key={p.key} className="flex flex-wrap items-baseline justify-between gap-x-4 gap-y-1 px-3 py-2.5 text-sm">
                      {set.enabled && p.policy_id ? (
                        <Link to="/policies/$id" params={{ id: String(p.policy_id) }} className="text-text-1 underline-offset-2 hover:underline">{p.name}</Link>
                      ) : (
                        <span className="text-text-1">{p.name}</span>
                      )}
                      <span className="text-text-3">
                        {p.platform ? p.platform.split(',').map((x) => platformLabel(x.trim())).join(', ') : 'All'} · On failure: {p.on_failure}
                      </span>
                    </li>
                  ))}
                </ul>
                {set.updated_by && set.updated_at && (
                  <span className="text-xs text-text-3">
                    Turned {set.enabled ? 'on' : 'off'} by {set.updated_by} on {formatDateTime(set.updated_at)}
                  </span>
                )}
              </div>
            </Card>
          ))}
        </div>
      )}
    </NewItemPage>
  )
}
