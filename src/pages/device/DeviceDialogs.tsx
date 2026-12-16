import { useState, type ReactNode } from 'react'
import { TriangleAlert } from 'lucide-react'
import { Button } from '../../components/Button'
import Checkbox from '../../components/Checkbox'
import Dropdown from '../../components/Dropdown'
import Modal, { ModalActions, ModalDescription, ModalTitle } from '../../components/Modal'
import { useGroups, useScripts } from '../../api/fleet'
import { inputClass } from '../../utils/fields'

// What the dialogs need to know about the device.
export type DialogDevice = {
  display_name: string
  original_name: string
  serial: string
  platform: string
  used_by: string | null
  group_id: number | null
  accounts: string[]
}

export type DialogKind = 'name' | 'used_by' | 'group' | 'script' | 'restart' | 'shutdown' | 'password' | 'lock' | 'erase' | 'delete' | 'replace_key' | 'withdraw'

type Props = { device: DialogDevice; onClose: () => void; onDone: (kind: DialogKind) => void }

function Frame({ title, danger, children, confirm, confirmDisabled, onConfirm, onClose }: {
  title: string
  danger?: boolean
  children?: ReactNode
  confirm: string
  confirmDisabled?: boolean
  onConfirm: () => void
  onClose: () => void
}) {
  return (
    <Modal open onClose={onClose}>
      <div className="flex gap-4">
        {danger && (
          <div className="flex size-10 shrink-0 items-center justify-center rounded-full bg-destructive/10">
            <TriangleAlert className="size-5 text-destructive" />
          </div>
        )}
        <div className="flex min-w-0 flex-1 flex-col gap-4">
          <ModalTitle>{title}</ModalTitle>
          {children}
        </div>
      </div>
      <ModalActions>
        <Button variant="outlined" size="sm" onClick={onClose}>Cancel</Button>
        <Button variant={danger ? 'red' : 'normal'} size="sm" disabled={confirmDisabled} onClick={onConfirm}>{confirm}</Button>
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
function TypeName({ device, value, onChange }: { device: DialogDevice; value: string; onChange: (v: string) => void }) {
  return (
    <Field label={`Type ${device.display_name} to confirm`}>
      <input className={inputClass} value={value} onChange={(e) => onChange(e.target.value)} autoComplete="off" spellCheck={false} />
    </Field>
  )
}

export default function DeviceDialog({ kind, device, onClose, onDone }: Props & { kind: DialogKind }) {
  const [text, setText] = useState('')
  const [choice, setChoice] = useState<string>('')
  const [mustChange, setMustChange] = useState(true)
  const [signOut, setSignOut] = useState(false)
  const done = () => onDone(kind)
  const typed = text.trim() === device.display_name
  const groups = useGroups()
  const scripts = useScripts()
  const ext = device.platform === 'windows' ? '.ps1' : '.sh'

  switch (kind) {
    case 'name':
      return (
        <Frame title="Display name" confirm="Save" confirmDisabled={!text.trim()} onConfirm={done} onClose={onClose}>
          <Field label="Name">
            <input className={inputClass} defaultValue={device.display_name} onChange={(e) => setText(e.target.value)} />
          </Field>
          <ModalDescription>Original name: {device.original_name}</ModalDescription>
        </Frame>
      )
    case 'used_by':
      return (
        <Frame title='"Used by" email' confirm="Save" onConfirm={done} onClose={onClose}>
          <Field label="Email">
            <input type="email" className={inputClass} defaultValue={device.used_by ?? ''} placeholder="name@example.com" onChange={(e) => setText(e.target.value)} />
          </Field>
          <ModalDescription>Leave empty to remove it.</ModalDescription>
        </Frame>
      )
    case 'group':
      return (
        <Frame title="Change group" confirm="Save" confirmDisabled={!choice} onConfirm={done} onClose={onClose}>
          <Dropdown
            options={[{ value: '-', label: 'No group' }, ...(groups.data ?? []).map((g) => ({ value: String(g.id), label: g.name }))]}
            value={choice || (device.group_id ? String(device.group_id) : '-')}
            onChange={(v) => setChoice(String(v))}
          />
        </Frame>
      )
    case 'script':
      return (
        <Frame title="Run script" confirm="Run" confirmDisabled={!choice} onConfirm={done} onClose={onClose}>
          <Dropdown options={(scripts.data ?? []).filter((s) => s.name.endsWith(ext)).map((s) => ({ value: String(s.id), label: s.name }))} value={choice} onChange={(v) => setChoice(String(v))} placeholder="Pick a script" searchable />
          <ModalDescription>It runs when the device is next online.</ModalDescription>
        </Frame>
      )
    case 'restart':
    case 'shutdown':
      return (
        <Frame title={kind === 'restart' ? 'Restart device' : 'Shut down device'} confirm={kind === 'restart' ? 'Restart' : 'Shut down'} onConfirm={done} onClose={onClose}>
          <ModalDescription>Whoever is using {device.display_name} gets a warning, and it {kind === 'restart' ? 'restarts' : 'shuts down'} a minute later. Unsaved work is lost.</ModalDescription>
        </Frame>
      )
    case 'password':
      return (
        <Frame title="Change password" confirm="Change password" confirmDisabled={!choice} onConfirm={done} onClose={onClose}>
          <Field label="Account">
            <Dropdown options={device.accounts.map((a) => ({ value: a, label: a }))} value={choice} onChange={(v) => setChoice(String(v))} placeholder="Pick an account" />
          </Field>
          <Field label="Password">
            <input type="password" autoComplete="new-password" className={inputClass} placeholder="Leave empty for a random one" onChange={(e) => setText(e.target.value)} />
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
    case 'lock':
      return (
        <Frame title="Lock device" danger confirm="Lock" confirmDisabled={!typed} onConfirm={done} onClose={onClose}>
          <ModalDescription>
            {device.display_name} restarts 30 seconds after it gets the lock, and from then on only starts with the BitLocker recovery key shown on this page. Nothing on it is removed.
          </ModalDescription>
          <TypeName device={device} value={text} onChange={setText} />
        </Frame>
      )
    case 'erase':
      return (
        <Frame title="Erase device" danger confirm="Erase" confirmDisabled={!typed} onConfirm={done} onClose={onClose}>
          <ModalDescription>
            Everything on {device.display_name} (serial {device.serial}) is removed and Windows is set up again. This cannot be undone.
          </ModalDescription>
          <TypeName device={device} value={text} onChange={setText} />
        </Frame>
      )
    case 'delete':
      return (
        <Frame title="Delete device" danger confirm="Delete" onConfirm={done} onClose={onClose}>
          <ModalDescription>
            {device.display_name} is removed from Fleet and its recovery key goes to the archive. If its agent is still installed, it comes back as a new device.
          </ModalDescription>
        </Frame>
      )
    case 'replace_key':
      return (
        <Frame title="Replace recovery key" confirm="Replace key" onConfirm={done} onClose={onClose}>
          <ModalDescription>The device makes a new recovery key and sends it to Fleet. The current key stops working once the new one is stored.</ModalDescription>
        </Frame>
      )
    case 'withdraw':
      return (
        <Frame title="Withdraw?" confirm="Withdraw" onConfirm={done} onClose={onClose}>
          <ModalDescription>The device has not picked it up yet, so nothing happens on it.</ModalDescription>
        </Frame>
      )
  }
}
