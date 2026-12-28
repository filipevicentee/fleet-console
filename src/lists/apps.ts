import { useNavigate } from '@tanstack/react-router'
import { ExternalLink, FileUp, Pencil, Trash2 } from 'lucide-react'
import { deleteApps } from '../api/actions'
import { currentVersionText, useApps } from '../api/fleet'
import type { MenuItem } from '../components/ActionMenu'
import { confirmAction } from '../utils/feedback'
import { EVERY_DEVICE, groupNames } from '../utils/groupChoice'

export type AppRow = {
  id: number
  name: string
  platform: 'macOS' | 'Windows'
  version: string | null
  size: number | null // bytes of the fallback file
  groups: string[] // offered to; empty = nobody, its groups are gone
  group_ids: number[]
  all_groups: boolean
  required: boolean
  hidden: boolean
  source: 'link' | 'link_file' | 'file'
  installed: number // devices that have it, by Fleet's software inventory
  behind: number // of those, on an older version than the current one
  on_versions: string // "4.41.105: 12, 4.40.2: 3"
  verified: boolean
}

// `enabled`: the catalog is not for observers, so the search does not ask Fleet for it then.
export function useAppList(enabled = true) {
  const apps = useApps(enabled)
  const groups = apps.data?.groups ?? []
  const all: AppRow[] = (apps.data?.apps ?? []).map((a) => ({
    id: a.id,
    name: a.name,
    platform: a.platform === 'windows' ? 'Windows' : 'macOS',
    version: currentVersionText(a),
    verified: a.version_state === 'verified' || !a.version_state,
    size: a.has_file ? a.size : null,
    groups: a.all_groups ? [EVERY_DEVICE] : groupNames(a.group_ids, groups),
    group_ids: a.group_ids,
    all_groups: a.all_groups,
    required: !!a.required,
    hidden: !!a.hidden,
    source: a.url && a.has_file ? 'link_file' : a.url ? 'link' : 'file',
    installed: a.devices_installed ?? 0,
    behind: a.devices_behind ?? 0,
    on_versions: (a.versions ?? []).map((v) => `${v.version || 'no version'}: ${v.devices}`).join(', '),
  }))
  return { all, groups, loading: enabled && apps.isPending, error: apps.error }
}

export const appSearchText = (a: AppRow) => [a.name]

export function askRemoveApps(rows: AppRow[]) {
  confirmAction({
    title: rows.length === 1 ? `Remove "${rows[0].name}"?` : `Remove ${rows.length} apps?`,
    description: 'Installs still waiting are called off. Nothing is uninstalled from devices.',
    confirmLabel: 'Remove',
    run: () => deleteApps(rows.map((a) => a.id)),
    done: rows.length === 1 ? 'App removed.' : 'Apps removed.',
  })
}

export function useAppActions() {
  const navigate = useNavigate()
  return (a: AppRow): MenuItem[] => {
    const params = { id: String(a.id) }
    return [
      { label: 'Open', icon: ExternalLink, onSelect: () => navigate({ to: '/app-catalog/$id', params }) },
      { label: 'Edit', icon: Pencil, onSelect: () => navigate({ to: '/app-catalog/$id/edit', params }) },
      { label: 'Replace file', icon: FileUp, onSelect: () => navigate({ to: '/app-catalog/$id/edit', params }) },
      { label: 'Remove', icon: Trash2, destructive: true, onSelect: () => askRemoveApps([a]) },
    ]
  }
}
