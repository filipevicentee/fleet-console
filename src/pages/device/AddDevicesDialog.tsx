import { useState } from 'react'
import { Search } from 'lucide-react'
import { setHostsGroup } from '../../api/actions'
import { platformLabel, useGroupAssignments, useGroups, useHosts } from '../../api/fleet'
import { Button } from '../../components/Button'
import Checkbox from '../../components/Checkbox'
import Modal, { ModalActions, ModalTitle } from '../../components/Modal'
import { toast } from '../../utils/feedback'
import { inputClass } from '../../utils/fields'

// Picks devices by name or serial and moves them into the group.
export default function AddDevicesDialog({ groupId, groupName, onClose }: { groupId: number; groupName: string; onClose: () => void }) {
  const [q, setQ] = useState('')
  const [picked, setPicked] = useState<Map<number, string>>(new Map())
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')
  const hosts = useHosts({ q: q.trim() || undefined, perPage: 50 })
  const groups = useGroups()
  const assignments = useGroupAssignments()
  const groupOf = (id: number) => {
    const g = assignments.data?.host_groups[String(id)]
    return g ? groups.data?.find((x) => x.id === g)?.name : undefined
  }
  const toggle = (id: number, name: string) =>
    setPicked((m) => {
      const next = new Map(m)
      if (next.has(id)) next.delete(id)
      else next.set(id, name)
      return next
    })

  const save = async () => {
    setBusy(true)
    setError('')
    try {
      await setHostsGroup([...picked.keys()], groupId)
      toast(`${picked.size === 1 ? 'Device' : `${picked.size} devices`} added to ${groupName}.`)
      onClose()
    } catch (e) {
      setError(e instanceof Error ? e.message : 'The devices could not be added.')
      setBusy(false)
    }
  }

  return (
    <Modal open onClose={() => !busy && onClose()}>
      <div className="flex flex-col gap-4">
        <ModalTitle>Add devices to {groupName}</ModalTitle>
        <div className="relative">
          <Search className="pointer-events-none absolute top-1/2 left-3 size-4 -translate-y-1/2 text-text-3" strokeWidth={1.5} />
          <input className={`${inputClass} pl-9`} placeholder="Search by name, serial or email" value={q} onChange={(e) => setQ(e.target.value)} autoFocus />
        </div>
        <div className="flex max-h-80 flex-col overflow-y-auto rounded-lg border border-border">
          {hosts.isPending ? (
            <span className="p-3 text-sm text-text-3">Loading…</span>
          ) : (hosts.data?.hosts ?? []).length === 0 ? (
            <span className="p-3 text-sm text-text-3">No devices found.</span>
          ) : (
            (hosts.data?.hosts ?? []).map((h) => {
              const current = groupOf(h.id)
              const here = assignments.data?.host_groups[String(h.id)] === groupId
              return (
                <label key={h.id} className={`flex items-center gap-3 border-b border-border px-3 py-2 text-sm last:border-b-0 ${here ? 'opacity-60' : 'cursor-pointer hover:bg-hover'}`}>
                  <Checkbox checked={here || picked.has(h.id)} disabled={here} onChange={() => toggle(h.id, h.display_name)} label={h.display_name} />
                  <span className="min-w-0 flex-1 truncate text-text-1">{h.display_name}</span>
                  <span className="shrink-0 text-text-3">{here ? 'Already in it' : current ? `In ${current}` : platformLabel(h.platform)}</span>
                </label>
              )
            })
          )}
        </div>
        {error && <p role="alert" className="text-sm text-destructive">{error}</p>}
      </div>
      <ModalActions>
        <Button variant="outlined" size="sm" onClick={onClose} disabled={busy}>Cancel</Button>
        <Button size="sm" disabled={picked.size === 0} isLoading={busy} onClick={save}>
          {picked.size > 1 ? `Add ${picked.size} devices` : 'Add'}
        </Button>
      </ModalActions>
    </Modal>
  )
}
