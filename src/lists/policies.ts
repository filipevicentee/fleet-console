import { useNavigate } from '@tanstack/react-router'
import { ExternalLink, Pencil, Trash2 } from 'lucide-react'
import { deletePolicies } from '../api/actions'
import { canEdit, useMe } from '../api/auth'
import { platformLabel, useAutomation, useBuiltinPolicyIds, useGroupAssignments, useGroups, usePolicies } from '../api/fleet'
import type { MenuItem } from '../components/ActionMenu'
import { confirmAction } from '../utils/feedback'
import { groupNames } from '../utils/groupChoice'

export type PolicyRow = {
  id: number
  name: string
  platform: string[] // e.g. ["macOS", "Windows"]
  groups: string[]
  group_ids: number[] // none = every device
  passing: number
  failing: number
  on_failure: 'check' | 'notify' | 'script'
  builtin: boolean
}

export function usePolicyList() {
  const policies = usePolicies()
  const groups = useGroups()
  const assignments = useGroupAssignments()
  const automation = useAutomation()
  const builtinIds = useBuiltinPolicyIds()
  const builtin = new Set(builtinIds.data ?? [])
  const groupIds = (id: number) => assignments.data?.policy_groups[String(id)] ?? []
  const all: PolicyRow[] = (policies.data ?? []).map((p) => ({
    id: p.id,
    name: p.name,
    platform: p.platform ? p.platform.split(',').map((x) => platformLabel(x.trim())) : ['All'],
    groups: groupNames(groupIds(p.id), groups.data),
    group_ids: groupIds(p.id),
    passing: p.passing_host_count,
    failing: p.failing_host_count,
    on_failure: automation.data?.policies[String(p.id)]?.action ?? 'check',
    builtin: builtin.has(p.id),
  }))
  return { all, groups: groups.data ?? [], loading: policies.isPending || assignments.isPending || builtinIds.isPending, error: policies.error }
}

export const policySearchText = (p: PolicyRow) => [p.name]

export function askDeletePolicies(rows: PolicyRow[]) {
  confirmAction({
    title: rows.length === 1 ? `Delete "${rows[0].name}"?` : `Delete ${rows.length} policies?`,
    description: 'Their results on every device are deleted too.',
    confirmLabel: 'Delete',
    run: () => deletePolicies(rows.map((p) => p.id)),
    done: rows.length === 1 ? 'Policy deleted.' : 'Policies deleted.',
  })
}

export function usePolicyActions() {
  const navigate = useNavigate()
  const editable = canEdit(useMe().data)
  return (p: PolicyRow): MenuItem[] => {
    const params = { id: String(p.id) }
    return [
      { label: 'Open', icon: ExternalLink, onSelect: () => navigate({ to: '/policies/$id', params }) },
      ...(editable ? [{ label: 'Edit', icon: Pencil, onSelect: () => navigate({ to: '/policies/$id/edit', params }) }] : []),
      // Built-in policies are not deleted here: they go when their set is turned off.
      ...(editable && !p.builtin ? [{ label: 'Delete', icon: Trash2, destructive: true, onSelect: () => askDeletePolicies([p]) }] : []),
    ]
  }
}
