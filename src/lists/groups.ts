import { useNavigate } from '@tanstack/react-router'
import { ExternalLink, Pencil, Trash2 } from 'lucide-react'
import { deleteGroup } from '../api/actions'
import { canEdit, useMe } from '../api/auth'
import { useGroups } from '../api/fleet'
import type { MenuItem } from '../components/ActionMenu'
import { confirmAction } from '../utils/feedback'

export type GroupRow = {
  id: number
  name: string
  devices: number
  policies: number
  enroll_secret_linked: boolean
}

export function useGroupList() {
  const groups = useGroups()
  const all: GroupRow[] = (groups.data ?? []).map((g) => ({ id: g.id, name: g.name, devices: g.host_count, policies: g.policy_count, enroll_secret_linked: !!g.has_enroll_secret }))
  return { all, loading: groups.isPending, error: groups.error }
}

export const groupSearchText = (g: GroupRow) => [g.name]

// A group with policies is refused by the server: they would suddenly apply to every device.
export function askDeleteGroups(rows: GroupRow[]) {
  const name = rows.length === 1 ? `"${rows[0].name}"` : `${rows.length} groups`
  confirmAction({
    title: `Delete ${name}?`,
    description: rows.some((g) => g.policies > 0)
      ? 'A group that still has policies cannot be deleted: take its policies out first (Edit).'
      : 'Their devices end up in no group.',
    confirmLabel: 'Delete',
    run: async () => {
      for (const g of rows) await deleteGroup(g.id)
    },
    done: rows.length === 1 ? 'Group deleted.' : 'Groups deleted.',
  })
}

export function useGroupActions() {
  const navigate = useNavigate()
  const editable = canEdit(useMe().data)
  return (g: GroupRow): MenuItem[] => {
    const params = { id: String(g.id) }
    return [
      { label: 'Open', icon: ExternalLink, onSelect: () => navigate({ to: '/groups/$id', params }) },
      ...(editable
        ? [
            { label: 'Edit', icon: Pencil, onSelect: () => navigate({ to: '/groups/$id/edit', params }) },
            { label: 'Delete', icon: Trash2, destructive: true, onSelect: () => askDeleteGroups([g]) },
          ]
        : []),
    ]
  }
}
