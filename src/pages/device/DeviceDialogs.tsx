import { useEffect, useState, type ReactNode } from 'react'
import { useQuery } from '@tanstack/react-query'
import { Copy, Eye, EyeOff, TriangleAlert } from 'lucide-react'
import {
  changePassword, deleteHosts, dismissErase, eraseHost, hostAction, lockHost, passwordStatus, revealPassword, runRecoveryKeyScript, runScript,
  setDisplayName, setHostGroup, setUsedBy, withdrawErase, withdrawLock, type PasswordChange,
} from '../../api/actions'
import { useGroups, useScripts } from '../../api/fleet'
import { Button } from '../../components/Button'
import Checkbox from '../../components/Checkbox'
import Dropdown from '../../components/Dropdown'
import Modal, { ModalActions, ModalDescription, ModalTitle } from '../../components/Modal'
import { toast } from '../../utils/feedback'
import { inputClass } from '../../utils/fields'
import { formatDateTime } from '../../utils/format'

// What the dialogs need to know about the device.
export type DialogDevice = {
  id: number
  display_name: string
  // The name the server checks a typed confirmation against (lock, erase).
  confirm_name: string
  original_name: string
  serial: string
  platform: string
  used_by: string | null
  group_id: number | null
  accounts: string[]
}

export type DialogKind =
  | 'name' | 'used_by' | 'group' | 'script' | 'restart' | 'shutdown' | 'password' | 'lock' | 'erase' | 'delete'
  | 'replace_key' | 'withdraw_lock' | 'withdraw_erase' | 'dismiss_erase'

type Props = { device: DialogDevice; onClose: () => void; onDone: (kind: DialogKind) => void }

function Frame({ title, danger, children, confirm, confirmDisabled, busy, error, onConfirm, onClose }: {
  title: string
  danger?: boolean
  children?: ReactNode
  confirm?: string // none: the dialog only shows something, with a Close button
  confirmDisabled?: boolean
  busy?: boolean
  error?: string
  onConfirm?: () => void
  onClose: () => void
}) {
  return (
    <Modal open onClose={() => !busy && onClose()}>
      <div className="flex gap-4">
        {danger && (
          <div className="flex size-10 shrink-0 items-center justify-center rounded-full bg-destructive/10">
            <TriangleAlert className="size-5 text-destructive" />
          </div>
        )}
        <div className="flex min-w-0 flex-1 flex-col gap-4">
          <ModalTitle>{title}</ModalTitle>
          {children}
          {error && <p role="alert" className="text-sm text-destructive">{error}</p>}
        </div>
      </div>
      <ModalActions>
        <Button variant="outlined" size="sm" onClick={onClose} disabled={busy}>{confirm ? 'Cancel' : 'Close'}</Button>
        {confirm && (
          <Button variant={danger ? 'red' : 'normal'} size="sm" disabled={confirmDisabled} isLoading={busy} onClick={onConfirm}>{confirm}</Button>
        )}
      </ModalActions>
    </Modal>
  )
}

function Field({ label, children }: { label: string; children: ReactNode }) {
  return (
    <label className="flex flex-col gap-1.5 text-sm text-text-1">
      {label}
      {children}
    </label>
  )
}

// Confirmation by typing the device's name, for what cannot be undone.
function TypeName({ name, value, onChange }: { name: string; value: string; onChange: (v: string) => void }) {
  return (
    <Field label={`Type ${name} to confirm`}>
      <input className={inputClass} value={value} onChange={(e) => onChange(e.target.value)} autoComplete="off" spellCheck={false} />
    </Field>
  )
}

const SIGN_OUT: Record<string, string> = {
  done: 'The account was signed out of the device.',
  not_signed_in: 'The account was not signed in, so there was nothing to sign out.',
  started: 'Windows had not finished signing the account out: check at the device, or restart it.',
  failed: 'The account could not be signed out: sign it out at the device, or restart it.',
  unknown: 'The device did not say whether the account was signed out: check at the device.',
}

// What happened to a password change: waiting for the device, then the password (random ones only).
function PasswordResult({ hostId, change }: { hostId: number; change: PasswordChange }) {
  const [shown, setShown] = useState<string | null>(null)
  const [error, setError] = useState('')
  const [busy, setBusy] = useState(false)
  useEffect(() => {
    if (!shown) return
    const t = setTimeout(() => setShown(null), 60_000)
    return () => clearTimeout(t)
  }, [shown])

  // Recorded on the server as a view, with the user's name.
  const show = async () => {
    setBusy(true)
    setError('')
    try {
      setShown((await revealPassword(hostId, change.id)).password)
    } catch (e) {
      setError(e instanceof Error ? e.message : 'The password could not be shown.')
    } finally {
      setBusy(false)
    }
  }

  const lines: ReactNode[] = []
  if (change.status === 'pending') lines.push(`Waiting for the device: it changes the password of ${change.username} when it is next online.`)
  if (change.status === 'failed') lines.push(<span className="text-destructive">The password was not changed{change.detail ? `: ${change.detail}` : '.'}</span>)
  if (change.status === 'canceled') lines.push('The change was called off before the device made it.')
  if (change.status === 'expired') lines.push('The new password can no longer be shown here (it is kept for a day).')
  if (change.status === 'done' || change.status === 'ready') {
    lines.push(`The password of ${change.username} was changed${change.changed_at ? ` on ${formatDateTime(change.changed_at)}` : ''}.`)
    if (change.typed) lines.push('It is the one you typed; Fleet did not keep it.')
    if (change.force_change) lines.push('Windows asks for a new one at the next sign-in.')
  }
  if (change.sign_out && change.sign_out_result) lines.push(SIGN_OUT[change.sign_out_result] ?? '')
  if (change.note) lines.push(change.note)

  return (
    <div className="flex flex-col gap-3">
      {lines.map((l, i) => (
        <ModalDescription key={i}>{l}</ModalDescription>
      ))}
      {change.status === 'ready' && !change.typed && (
        <>
          <code className={`rounded-lg border border-border bg-hover p-3 font-mono text-sm text-text-1 ${shown ? 'select-all' : 'blur-sm select-none'}`}>{shown ?? 'Xxxx-xxxx-xxxx'}</code>
          <div className="flex gap-2">
            <Button size="sm" variant="outlined" icon={shown ? <EyeOff /> : <Eye />} isLoading={busy} onClick={shown ? () => setShown(null) : show}>
              {shown ? 'Hide' : 'Show password'}
            </Button>
            <Button
              size="sm"
              variant="outlined"
              icon={<Copy />}
              disabled={!shown}
              onClick={() => shown && navigator.clipboard.writeText(shown).then(() => toast('Copied. It stays in the clipboard until you copy something else.'))}
            >
              Copy
            </Button>
          </div>
          {error && <p className="text-sm text-destructive">{error}</p>}
        </>
      )}
    </div>
  )
}

function PasswordDialog({ device, onClose }: { device: DialogDevice; onClose: () => void }) {
  const [account, setAccount] = useState('')
  const [password, setPassword] = useState('')
  const [mustChange, setMustChange] = useState(true)
  const [signOut, setSignOut] = useState(false)
  const [asked, setAsked] = useState(false)
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')
  // Asked again every 5 seconds while the device has not answered.
  const status = useQuery({
    queryKey: ['host', device.id, 'password'],
    queryFn: () => passwordStatus(device.id),
    refetchInterval: (q) => (q.state.data?.latest?.status === 'pending' ? 5_000 : false),
  })
  const latest = status.data?.latest
  // A change under way, or one whose password can still be read, is shown first.
  const showResult = asked || latest?.status === 'pending' || latest?.status === 'ready'

  const submit = async () => {
    setBusy(true)
    setError('')
    try {
      await changePassword(device.id, { username: account, password, force_change: mustChange, sign_out: signOut })
      await status.refetch()
      setAsked(true)
    } catch (e) {
      setError(e instanceof Error ? e.message : 'The change could not be asked for.')
    } finally {
      setBusy(false)
    }
  }

  if (showResult && latest) {
    return (
      <Frame title={`Change password · ${latest.username}`} onClose={onClose}>
        <PasswordResult hostId={device.id} change={latest} />
      </Frame>
    )
  }
  const accounts = status.data?.accounts ?? device.accounts
  return (
    <Frame title="Change password" confirm="Change password" confirmDisabled={!account} busy={busy} error={error || status.error?.message} onConfirm={submit} onClose={onClose}>
      <Field label="Account">
        <Dropdown options={accounts.map((a) => ({ value: a, label: a }))} value={account} onChange={(v) => setAccount(String(v))} placeholder="Pick an account" />
      </Field>
      <Field label="Password">
        {/* Not a browser password field: the browser must not offer to save a password set on someone else's device. */}
        <input type="text" autoComplete="off" spellCheck={false} data-1p-ignore data-lpignore="true" className={`${inputClass} [-webkit-text-security:disc]`} placeholder="Leave empty for a random one" value={password} onChange={(e) => setPassword(e.target.value)} />
      </Field>
      <div className="flex flex-col gap-2.5 text-sm text-text-1">
        <label className="flex cursor-pointer items-center gap-2.5">
          <Checkbox checked={mustChange} onChange={setMustChange} label="Ask for a new password at the next sign-in" />
          Ask for a new password at the next sign-in
        </label>
        <label className="flex cursor-pointer items-center gap-2.5">
          <Checkbox checked={signOut} onChange={setSignOut} label="Sign the account out right after the change" />
          Sign the account out right after the change
        </label>
      </div>
    </Frame>
  )
}

export default function DeviceDialog({ kind, device, onClose, onDone }: Props & { kind: DialogKind }) {
  const [text, setText] = useState<string | null>(null)
  const [choice, setChoice] = useState<string>('')
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')
  const groups = useGroups()
  const scripts = useScripts()
  const ext = device.platform === 'windows' ? '.ps1' : '.sh'
  const typed = (text ?? '').trim() === device.confirm_name

  // Runs the action; on success closes with a short message, else says why in the dialog.
  const go = (run: () => Promise<unknown>, done: string) => async () => {
    setBusy(true)
    setError('')
    try {
      await run()
      toast(done)
      onDone(kind)
    } catch (e) {
      setError(e instanceof Error ? e.message : 'It did not work.')
      setBusy(false)
    }
  }
  const frame = { busy, error, onClose }
  const name = text ?? device.display_name
  const email = text ?? device.used_by ?? ''

  switch (kind) {
    case 'name':
      return (
        <Frame title="Display name" confirm="Save" confirmDisabled={!name.trim()} onConfirm={go(() => setDisplayName(device.id, name.trim()), 'Name saved.')} {...frame}>
          <Field label="Name">
            <input className={inputClass} value={name} onChange={(e) => setText(e.target.value)} />
          </Field>
          <ModalDescription>Original name: {device.original_name}</ModalDescription>
        </Frame>
      )
    case 'used_by':
      return (
        <Frame title='"Used by" email' confirm="Save" onConfirm={go(() => setUsedBy(device.id, email), email.trim() ? 'Email saved.' : 'Email removed.')} {...frame}>
          <Field label="Email">
            <input type="email" className={inputClass} value={email} placeholder="name@example.com" onChange={(e) => setText(e.target.value)} />
          </Field>
          <ModalDescription>Leave empty to remove it.</ModalDescription>
        </Frame>
      )
    case 'group':
      return (
        <Frame
          title="Change group"
          confirm="Save"
          confirmDisabled={!choice}
          onConfirm={go(() => setHostGroup(device.id, choice === '-' ? null : Number(choice)), 'Group changed. The device gets its new policies at its next check.')}
          {...frame}
        >
          <Dropdown
            options={[{ value: '-', label: 'No group' }, ...(groups.data ?? []).map((g) => ({ value: String(g.id), label: g.name }))]}
            value={choice || (device.group_id ? String(device.group_id) : '-')}
            onChange={(v) => setChoice(String(v))}
          />
        </Frame>
      )
    case 'script':
      return (
        <Frame title="Run script" confirm="Run" confirmDisabled={!choice} onConfirm={go(() => runScript(device.id, Number(choice)), 'Script queued: it runs when the device is next online.')} {...frame}>
          <Dropdown options={(scripts.data ?? []).filter((s) => s.name.endsWith(ext)).map((s) => ({ value: String(s.id), label: s.name }))} value={choice} onChange={(v) => setChoice(String(v))} placeholder="Pick a script" searchable />
          <ModalDescription>It runs when the device is next online.</ModalDescription>
        </Frame>
      )
    case 'restart':
    case 'shutdown':
      return (
        <Frame
          title={kind === 'restart' ? 'Restart device' : 'Shut down device'}
          confirm={kind === 'restart' ? 'Restart' : 'Shut down'}
          onConfirm={go(() => hostAction(device.id, kind), kind === 'restart' ? 'Restart queued.' : 'Shut down queued.')}
          {...frame}
        >
          <ModalDescription>Whoever is using {device.display_name} gets a warning, and it {kind === 'restart' ? 'restarts' : 'shuts down'} a minute later. Unsaved work is lost.</ModalDescription>
        </Frame>
      )
    case 'password':
      return <PasswordDialog device={device} onClose={onClose} />
    case 'lock':
      return (
        <Frame title="Lock device" danger confirm="Lock" confirmDisabled={!typed} onConfirm={go(() => lockHost(device.id, (text ?? '').trim()), 'Lock asked for. The device restarts when it gets it.')} {...frame}>
          <ModalDescription>
            {device.display_name} restarts 30 seconds after it gets the lock, and from then on only starts with the BitLocker recovery key shown on this page. Nothing on it is removed.
          </ModalDescription>
          <TypeName name={device.confirm_name} value={text ?? ''} onChange={setText} />
        </Frame>
      )
    case 'erase':
      return (
        <Frame title="Erase device" danger confirm="Erase" confirmDisabled={!typed} onConfirm={go(() => eraseHost(device.id, (text ?? '').trim()), 'Erase asked for.')} {...frame}>
          <ModalDescription>
            Everything on {device.display_name} (serial {device.serial || 'unknown'}) is removed and Windows is set up again. If it is switched off half-way or Windows cannot finish, it may start
            again as it was, or Windows may have to be installed again from a USB stick.
          </ModalDescription>
          <TypeName name={device.confirm_name} value={text ?? ''} onChange={setText} />
        </Frame>
      )
    case 'delete':
      return (
        <Frame title="Delete device" danger confirm="Delete" onConfirm={go(() => deleteHosts([device.id]), `${device.display_name} deleted.`)} {...frame}>
          <ModalDescription>
            {device.display_name} is removed from Fleet and its recovery key goes to the archive. If its agent is still installed, it comes back as a new device.
          </ModalDescription>
        </Frame>
      )
    case 'replace_key':
      return (
        <Frame title="Replace recovery key" confirm="Replace key" onConfirm={go(() => runRecoveryKeyScript(device.id, true), 'The device makes a new key when it is next online.')} {...frame}>
          <ModalDescription>The device makes a new recovery key and sends it to Fleet. The current key stops working once the new one is stored.</ModalDescription>
        </Frame>
      )
    case 'withdraw_lock':
    case 'withdraw_erase':
      return (
        <Frame
          title={kind === 'withdraw_lock' ? 'Withdraw the lock?' : 'Withdraw the erase?'}
          confirm="Withdraw"
          onConfirm={go(() => (kind === 'withdraw_lock' ? withdrawLock(device.id) : withdrawErase(device.id)), 'Withdrawn: nothing happens on the device.')}
          {...frame}
        >
          <ModalDescription>The device has not picked it up yet, so nothing happens on it.</ModalDescription>
        </Frame>
      )
    case 'dismiss_erase':
      return (
        <Frame title="Erase did not go through" confirm="Dismiss" onConfirm={go(() => dismissErase(device.id), 'Dismissed.')} {...frame}>
          <ModalDescription>
            The same agent reported again after the erase, so {device.display_name} was not erased, or was put back as it was. Dismiss this, or ask for the erase again from Actions.
          </ModalDescription>
        </Frame>
      )
  }
}
