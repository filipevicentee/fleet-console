import { useNavigate } from '@tanstack/react-router'
import { CalendarDays, ExternalLink, MonitorUp, Network, PackageCheck, Pencil, RefreshCw, UserPen } from 'lucide-react'
import { refetchHosts } from '../api/actions'
import { canEdit, isAdmin, useMe } from '../api/auth'
import {
  isWindows, platformLabel, useAllHosts, useGroupAssignments, useGroups, useOnboarding, usedBy, type Group, type GroupAssignments, type Host, type Onboarding,
} from '../api/fleet'
import type { MenuItem } from '../components/ActionMenu'
import { changeGroup, runAction, showOnboardingWindow } from '../utils/feedback'

// Everything in src/lists is shared by a list's own page and the search in the top bar: its rows, what a search
// looks at, and what can be done with a row. So both find the same things and offer the same actions.

type Known = {
  group_id: number | null; group: string | null; used_by: string | null; platform_label: string
  onboarding?: Onboarding // only while it is being set up
}
export type Device = Host & Known

// Fleet's devices with what our server and this console add, by name.
export const asDevices = <H extends Host>(hosts: H[] = [], groups: Group[] = [], assignments?: GroupAssignments, onboarding?: Onboarding[] | null): (H & Known)[] =>
  hosts
    .map((h) => {
      const group_id = assignments?.host_groups[String(h.id)] || null
      return { ...h, group_id, group: groups.find((g) => g.id === group_id)?.name ?? null, used_by: usedBy(h.device_mapping), platform_label: platformLabel(h.platform), onboarding: onboarding?.find((o) => o.host_id === h.id) }
    })
    .sort((a, b) => a.display_name.localeCompare(b.display_name, undefined, { numeric: true }))

export function useDeviceList() {
  const hosts = useAllHosts()
  const groups = useGroups()
  const assignments = useGroupAssignments()
  const onboarding = useOnboarding()
  const all: Device[] = asDevices(hosts.data, groups.data, assignments.data, onboarding.data)
  return {
    all,
    groups: groups.data ?? [],
    withOnboarding: !!onboarding.data, // false on a server that does not know it
    loading: hosts.isPending || assignments.isPending || onboarding.isPending,
    // A look that failed once does not take the list off the page.
    error: hosts.error ?? (onboarding.data ? null : onboarding.error),
  }
}

export const refetchDevices = (ids: number[]) => runAction(() => refetchHosts(ids), ids.length === 1 ? 'Refetch asked for.' : `Refetch asked for on ${ids.length} devices.`)

export function useDeviceActions() {
  const navigate = useNavigate()
  const { data: me } = useMe()
  const editable = canEdit(me)
  return (device: Device): MenuItem[] => {
    const { id } = device
    const params = { id: String(id) }
    return [
      { label: 'Open', icon: ExternalLink, onSelect: () => navigate({ to: '/devices/$id', params }) },
      ...(editable && device.onboarding ? [{ label: 'Hand over', icon: PackageCheck, onSelect: () => showOnboardingWindow({ kind: 'hand_over', devices: [device] }) }] : []),
      ...(editable
        ? [
            { label: 'Edit', icon: Pencil, onSelect: () => navigate({ to: '/devices/$id/edit', params }) },
            { label: 'Change group', icon: Network, onSelect: () => changeGroup([id]) },
            ...(device.onboarding
              ? [
                  { label: 'Hand-over date', icon: CalendarDays, onSelect: () => showOnboardingWindow({ kind: 'date', hostIds: [id] }) },
                  ...(isWindows(device.platform) ? [{ label: 'Change name', icon: UserPen, onSelect: () => showOnboardingWindow({ kind: 'name', hostId: id }) }] : []),
                ]
              : []),
          ]
        : []),
      ...(isAdmin(me) && isWindows(device.platform) ? [{ label: 'Remote assist', icon: MonitorUp, onSelect: () => navigate({ to: '/devices/$id/assist', params }) }] : []),
      // Fleet lets observers ask for fresh details too.
      { label: 'Refetch', icon: RefreshCw, onSelect: () => refetchDevices([id]) },
    ]
  }
}
