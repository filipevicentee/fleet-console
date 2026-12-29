import { useNavigate } from '@tanstack/react-router'
import { ExternalLink, Network, Pencil, RefreshCw } from 'lucide-react'
import { refetchHosts } from '../api/actions'
import { canEdit, useMe } from '../api/auth'
import { platformLabel, useAllHosts, useGroupAssignments, useGroups, usedBy, type Group, type GroupAssignments, type Host } from '../api/fleet'
import type { MenuItem } from '../components/ActionMenu'
import { changeGroup, runAction } from '../utils/feedback'

// Everything in src/lists is shared by a list's own page and the search in the top bar: its rows, what a search
// looks at, and what can be done with a row. So both find the same things and offer the same actions.

type Known = { group_id: number | null; group: string | null; used_by: string | null; platform_label: string }
export type Device = Host & Known

// Fleet's devices with what our server and this console add, by name.
export const asDevices = <H extends Host>(hosts: H[] = [], groups: Group[] = [], assignments?: GroupAssignments): (H & Known)[] =>
  hosts
    .map((h) => {
      const group_id = assignments?.host_groups[String(h.id)] || null
      return { ...h, group_id, group: groups.find((g) => g.id === group_id)?.name ?? null, used_by: usedBy(h.device_mapping), platform_label: platformLabel(h.platform) }
    })
    .sort((a, b) => a.display_name.localeCompare(b.display_name, undefined, { numeric: true }))

export function useDeviceList() {
  const hosts = useAllHosts()
  const groups = useGroups()
  const assignments = useGroupAssignments()
  const all: Device[] = asDevices(hosts.data, groups.data, assignments.data)
  return { all, groups: groups.data ?? [], loading: hosts.isPending || assignments.isPending, error: hosts.error }
}

export const refetchDevices = (ids: number[]) => runAction(() => refetchHosts(ids), ids.length === 1 ? 'Refetch asked for.' : `Refetch asked for on ${ids.length} devices.`)

export function useDeviceActions() {
  const navigate = useNavigate()
  const editable = canEdit(useMe().data)
  return ({ id }: Device): MenuItem[] => {
    const params = { id: String(id) }
    return [
      { label: 'Open', icon: ExternalLink, onSelect: () => navigate({ to: '/devices/$id', params }) },
      ...(editable
        ? [
            { label: 'Edit', icon: Pencil, onSelect: () => navigate({ to: '/devices/$id/edit', params }) },
            { label: 'Change group', icon: Network, onSelect: () => changeGroup([id]) },
          ]
        : []),
      // Fleet lets observers ask for fresh details too.
      { label: 'Refetch', icon: RefreshCw, onSelect: () => refetchDevices([id]) },
    ]
  }
}
