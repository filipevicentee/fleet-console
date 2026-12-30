import { useState } from 'react'
import { handOver, undoHandOver } from '../api/actions'
import { isWindows, useOnboarding } from '../api/fleet'
import { runAction, toast, type HandOverDevice } from '../utils/feedback'
import { Button } from './Button'
import Checkbox from './Checkbox'
import Modal, { ModalActions, ModalDescription, ModalTitle } from './Modal'
import Pill from './Pill'

const TICK = 'Force password change on next sign-in'
const AT_SIGN_IN = 'at the next sign-in'

// Gives one or several devices to their people, whatever is still open on their checklists, and on Windows has them
// choose their own password. It can be taken back for a moment.
export default function HandOverDialog({ devices, onClose }: { devices: HandOverDevice[]; onClose: () => void }) {
  const onboarding = useOnboarding()
  const [ticked, setTicked] = useState(true)
  const [picked, setPicked] = useState<Record<number, string>>({}) // '' is nobody
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')

  const one = devices.length === 1
  const rows = devices.map((d) => {
    const known = onboarding.data?.find((o) => o.host_id === d.id)
    return { ...d, accounts: known?.accounts ?? [], account: picked[d.id] ?? known?.account ?? '' }
  })
  const possible = rows.some((r) => r.accounts.length)
  const force = ticked && possible
  const undecided = rows.filter((r) => r.accounts.length && !r.account)
  const away = rows.filter((r) => r.account && r.status !== 'online')
  const none = (r: HandOverDevice) => (isWindows(r.platform) ? 'Fleet does not know its accounts yet' : 'Windows only for now')

  const names = (ids: number[]) => {
    const all = ids.map((id) => devices.find((d) => d.id === id)?.display_name ?? 'The device')
    return all.length > 3 ? `${all.length} devices` : all.join(', ')
  }
  const undo = (ids: number[]) => runAction(async () => {
    const { host_ids, still_asking = [] } = await undoHandOver(ids)
    toast(`${names(host_ids)} back in onboarding.${still_asking.length ? ` Windows still asks for a new password ${AT_SIGN_IN}${host_ids.length > 1 ? ` on ${names(still_asking)}` : ''}.` : ''}`)
  })
  const save = async () => {
    setBusy(true)
    setError('')
    try {
      const wanted = force ? rows.filter((r) => r.account).map((r) => ({ host_id: r.id, username: r.account })) : []
      const { host_ids, not_asked = [] } = await handOver(devices.map((d) => d.id), wanted)
      onClose()
      if (!host_ids.length) return toast(one ? 'This device was handed over already.' : 'These devices were handed over already.')
      const asked = wanted.filter((w) => host_ids.includes(w.host_id) && !not_asked.some((n) => n.host_id === w.host_id))
      const says = !asked.length ? '' : one ? ` Windows asks ${asked[0].username} for a new password ${away.length ? 'once the device has been online' : AT_SIGN_IN}.`
        : ` ${asked.length === host_ids.length ? 'All of them ask' : asked.length === 1 ? `${names([asked[0].host_id])} asks` : `${asked.length} ask`} for a new password ${AT_SIGN_IN}.`
      toast(`${names(host_ids)} handed over.${says}`, false, { label: 'Undo', run: () => void undo(host_ids) })
      for (const reason of new Set(not_asked.map((n) => n.reason))) {
        toast(`No new password asked for on ${names(not_asked.filter((n) => n.reason === reason).map((n) => n.host_id))}: ${reason}`, true)
      }
    } catch (e) {
      setError(e instanceof Error ? e.message : one ? 'The device could not be handed over.' : 'The devices could not be handed over.')
      setBusy(false)
    }
  }

  return (
    <Modal open onClose={() => !busy && onClose()}>
      <form id="hand-over" className="flex flex-col gap-4" onSubmit={(e) => { e.preventDefault(); void save() }}>
        <ModalTitle>{one ? `Hand over ${devices[0].display_name}` : `Hand over ${devices.length} devices`}</ModalTitle>
        <div className="flex flex-col gap-1">
          <label className={`flex items-center gap-3 text-sm text-text-1 ${possible ? 'cursor-pointer' : 'opacity-60'}`}>
            <Checkbox label={TICK} checked={force} disabled={!possible} onChange={setTicked} />
            {TICK}
          </label>
          <div className="pl-7">
            <ModalDescription>
              {possible ? 'They sign in with the password they have now, and Windows has them choose their own.' : `${one ? none(devices[0]) : 'Fleet knows no Windows account on these devices'}.`}
            </ModalDescription>
          </div>
        </div>
        {force && (
          <ul className="flex max-h-64 flex-col divide-y divide-border overflow-y-auto rounded-lg border border-border px-3">
            {rows.map((r) => (
              <li key={r.id} className="flex min-h-11 items-center justify-between gap-3 py-2 text-sm">
                <span className="min-w-0 truncate text-text-1" title={one ? undefined : r.display_name}>{one ? 'Account' : r.display_name}</span>
                {r.accounts.length ? (
                  <span role="group" aria-label={`Account on ${r.display_name}`} className="flex min-w-0 flex-wrap justify-end gap-1.5">
                    {r.accounts.map((a) => <Pill key={a} label={a} on={a === r.account} onClick={() => setPicked({ ...picked, [r.id]: a === r.account ? '' : a })} />)}
                  </span>
                ) : (
                  <span className="shrink-0 text-xs text-text-3">{none(r)}</span>
                )}
              </li>
            ))}
          </ul>
        )}
        {force && undecided.length > 0 && (
          <p className="text-sm text-text-3">{one ? "Pick the person's account, or nobody is asked for a new password." : `Pick the person's account on ${names(undecided.map((r) => r.id))}, or nobody is asked there.`}</p>
        )}
        {force && away.length > 0 && (
          <p className="text-sm text-text-3">{one ? 'This device is offline: Windows asks' : `Offline: ${names(away.map((r) => r.id))}. Windows asks there`} at the first sign-in after it has been online.</p>
        )}
        {error && <p role="alert" className="text-sm text-destructive">{error}</p>}
      </form>
      <ModalActions>
        <Button variant="outlined" size="sm" onClick={onClose} disabled={busy}>Cancel</Button>
        <Button type="submit" form="hand-over" size="sm" isLoading={busy}>Hand over</Button>
      </ModalActions>
    </Modal>
  )
}
