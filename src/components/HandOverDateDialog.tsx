import { useState } from 'react'
import { setHandOverDate } from '../api/actions'
import { useOnboarding } from '../api/fleet'
import { toast } from '../utils/feedback'
import { inputClass } from '../utils/fields'
import { Button } from './Button'
import Modal, { ModalActions, ModalDescription, ModalTitle } from './Modal'

// The day a device in onboarding is given to its person, for one or several at once.
export default function HandOverDateDialog({ hostIds, onClose }: { hostIds: number[]; onClose: () => void }) {
  const onboarding = useOnboarding()
  const days = new Set(hostIds.map((id) => onboarding.data?.find((d) => d.host_id === id)?.due_on ?? ''))
  const [typed, setTyped] = useState<string | null>(null)
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')
  const day = typed ?? (days.size === 1 ? [...days][0] : '')

  const save = async () => {
    setBusy(true)
    setError('')
    try {
      await setHandOverDate(hostIds, day)
      toast(day ? 'Hand-over date saved.' : 'Hand-over date removed.')
      onClose()
    } catch (e) {
      setError(e instanceof Error ? e.message : 'The date could not be saved.')
      setBusy(false)
    }
  }

  return (
    <Modal open onClose={() => !busy && onClose()}>
      <form id="hand-over-date" className="flex flex-col gap-4" onSubmit={(e) => { e.preventDefault(); void save() }}>
        <ModalTitle>{hostIds.length === 1 ? 'Hand-over date' : `Hand-over date of ${hostIds.length} devices`}</ModalTitle>
        <input type="date" aria-label="Hand-over date" className={inputClass} value={day} onChange={(e) => setTyped(e.target.value)} />
        <ModalDescription>
          {days.size > 1 && 'These devices have different dates now. '}Clear it for none. An alert tells you the day before if something is still open.
        </ModalDescription>
        {error && <p role="alert" className="text-sm text-destructive">{error}</p>}
      </form>
      <ModalActions>
        <Button variant="outlined" size="sm" onClick={onClose} disabled={busy}>Cancel</Button>
        <Button type="submit" form="hand-over-date" size="sm" disabled={typed === null} isLoading={busy}>Save</Button>
      </ModalActions>
    </Modal>
  )
}
