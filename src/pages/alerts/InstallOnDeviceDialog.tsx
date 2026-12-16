import { useState } from 'react'
import { installApp } from '../../api/actions'
import { useApps } from '../../api/fleet'
import { Button } from '../../components/Button'
import Dropdown from '../../components/Dropdown'
import Modal, { ModalActions, ModalDescription, ModalTitle } from '../../components/Modal'
import { toast } from '../../utils/feedback'

// Any catalog app for the device's platform, also one not offered to its group.
export default function InstallOnDeviceDialog({ hostId, hostName, platform, requested, onClose }: {
  hostId: number
  hostName: string
  platform?: string
  requested?: string
  onClose: () => void
}) {
  const apps = useApps()
  const [appId, setAppId] = useState('')
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')
  const list = (apps.data?.apps ?? []).filter((a) => !platform || a.platform === platform)

  const install = async () => {
    setBusy(true)
    setError('')
    try {
      await installApp(Number(appId), hostId)
      toast(`The install was sent to ${hostName}. It starts when the device is online.`)
      onClose()
    } catch (e) {
      setError(e instanceof Error ? e.message : 'The install could not be started.')
      setBusy(false)
    }
  }

  return (
    <Modal open onClose={() => !busy && onClose()}>
      <div className="flex flex-col gap-4">
        <ModalTitle>Install on {hostName}</ModalTitle>
        {requested && <ModalDescription>Asked for: <span className="text-text-1">{requested}</span></ModalDescription>}
        {apps.isPending ? (
          <span className="text-sm text-text-3">Loading…</span>
        ) : list.length === 0 ? (
          <ModalDescription>The catalog has no app for this device. Add it to the App catalog first.</ModalDescription>
        ) : (
          <Dropdown options={list.map((a) => ({ value: String(a.id), label: a.version ? `${a.name} ${a.version}` : a.name }))} value={appId} onChange={(v) => setAppId(String(v))} placeholder="Pick an app" searchable />
        )}
        <ModalDescription>The request stays open: mark it as done once the app is on the device.</ModalDescription>
        {(error || apps.error) && <p role="alert" className="text-sm text-destructive">{error || apps.error?.message}</p>}
      </div>
      <ModalActions>
        <Button variant="outlined" size="sm" onClick={onClose} disabled={busy}>Cancel</Button>
        <Button size="sm" disabled={!appId} isLoading={busy} onClick={install}>Install</Button>
      </ModalActions>
    </Modal>
  )
}
