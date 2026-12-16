import { useState } from 'react'
import { setHostsGroup } from '../../api/actions'
import { useGroups } from '../../api/fleet'
import { Button } from '../../components/Button'
import Dropdown from '../../components/Dropdown'
import Modal, { ModalActions, ModalDescription, ModalTitle } from '../../components/Modal'
import { toast } from '../../utils/feedback'

// Moves several devices into one group (or out of their groups) at once.
export default function GroupPickerDialog({ hostIds, onClose }: { hostIds: number[]; onClose: () => void }) {
  const groups = useGroups()
  const [choice, setChoice] = useState('')
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')
  const n = hostIds.length

  const save = async () => {
    setBusy(true)
    setError('')
    try {
      await setHostsGroup(hostIds, choice === '-' ? null : Number(choice))
      toast(`Group changed for ${n === 1 ? 'the device' : `${n} devices`}. They get their new policies at their next check.`)
      onClose()
    } catch (e) {
      setError(e instanceof Error ? e.message : 'The group could not be changed.')
      setBusy(false)
    }
  }

  return (
    <Modal open onClose={() => !busy && onClose()}>
      <div className="flex flex-col gap-4">
        <ModalTitle>{n === 1 ? 'Change group' : `Change group of ${n} devices`}</ModalTitle>
        <Dropdown
          options={[{ value: '-', label: 'No group' }, ...(groups.data ?? []).map((g) => ({ value: String(g.id), label: g.name }))]}
          value={choice}
          onChange={(v) => setChoice(String(v))}
          placeholder="Pick a group"
        />
        <ModalDescription>A device is in one group at a time: this takes it out of the one it is in.</ModalDescription>
        {error && <p role="alert" className="text-sm text-destructive">{error}</p>}
      </div>
      <ModalActions>
        <Button variant="outlined" size="sm" onClick={onClose} disabled={busy}>Cancel</Button>
        <Button size="sm" disabled={!choice} isLoading={busy} onClick={save}>Save</Button>
      </ModalActions>
    </Modal>
  )
}
