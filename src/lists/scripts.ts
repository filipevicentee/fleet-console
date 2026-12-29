import { useNavigate } from '@tanstack/react-router'
import { Download, ExternalLink, Pencil, Trash2 } from 'lucide-react'
import { deleteScripts, downloadScripts } from '../api/actions'
import { canEdit, useMe } from '../api/auth'
import { useScripts } from '../api/fleet'
import type { MenuItem } from '../components/ActionMenu'
import { confirmAction, runAction } from '../utils/feedback'

export type ScriptRow = {
  id: number
  name: string
  platform: 'macOS' | 'Windows'
  created_at: string
  updated_at: string
}

export function useScriptList() {
  const scripts = useScripts()
  const all: ScriptRow[] = (scripts.data ?? []).map((s) => ({ ...s, platform: s.name.endsWith('.ps1') ? 'Windows' : 'macOS' }))
  return { all, loading: scripts.isPending, error: scripts.error }
}

export const scriptSearchText = (s: ScriptRow) => [s.name]

export const saveScripts = (rows: ScriptRow[]) => runAction(() => downloadScripts(rows))

export function askDeleteScripts(rows: ScriptRow[]) {
  confirmAction({
    title: rows.length === 1 ? `Delete "${rows[0].name}"?` : `Delete ${rows.length} scripts?`,
    description: 'Runs already waiting on devices are called off. Past results stay on the devices\' pages.',
    confirmLabel: 'Delete',
    run: () => deleteScripts(rows.map((s) => s.id)),
    done: rows.length === 1 ? 'Script deleted.' : 'Scripts deleted.',
  })
}

export function useScriptActions() {
  const navigate = useNavigate()
  const editable = canEdit(useMe().data)
  return (s: ScriptRow): MenuItem[] => {
    const params = { id: String(s.id) }
    return [
      { label: 'Open', icon: ExternalLink, onSelect: () => navigate({ to: '/scripts/$id', params }) },
      ...(editable ? [{ label: 'Edit', icon: Pencil, onSelect: () => navigate({ to: '/scripts/$id/edit', params }) }] : []),
      { label: 'Download', icon: Download, onSelect: () => saveScripts([s]) },
      ...(editable ? [{ label: 'Delete', icon: Trash2, destructive: true, onSelect: () => askDeleteScripts([s]) }] : []),
    ]
  }
}
