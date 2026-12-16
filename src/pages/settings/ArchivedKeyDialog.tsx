import { useEffect, useState } from 'react'
import { Copy, Eye } from 'lucide-react'
import { revealArchivedKey } from '../../api/actions'
import { refresh } from '../../api/queryClient'
import { Button } from '../../components/Button'
import Modal, { ModalActions, ModalDescription, ModalTitle } from '../../components/Modal'
import { toast } from '../../utils/feedback'

// Showing a key is recorded with your name under Notifications; it hides again after 60 seconds.
export default function ArchivedKeyDialog({ id, device, keyId, onClose }: { id: number; device: string; keyId: string; onClose: () => void }) {
  const [key, setKey] = useState<string | null>(null)
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')
  useEffect(() => {
    if (!key) return
    const t = setTimeout(onClose, 60_000)
    return () => clearTimeout(t)
  }, [key, onClose])

  const show = async () => {
    setBusy(true)
    setError('')
    try {
      const res = await revealArchivedKey(id)
      const k = res.keys?.find((x) => x.recovery_key_id === keyId) ?? res.keys?.[0]
      if (!k) throw new Error('Fleet holds no key for this entry.')
      setKey(k.recovery_password)
      void refresh(['key_archive'], ['notifications'])
    } catch (e) {
      setError(e instanceof Error ? e.message : 'The key could not be shown.')
    } finally {
      setBusy(false)
    }
  }

  return (
    <Modal open onClose={onClose}>
      <div className="flex flex-col gap-4">
        <ModalTitle>Recovery key · {device}</ModalTitle>
        <ModalDescription>
          Check that the key ID on the device&apos;s recovery screen starts with <span className="font-mono text-text-1">{keyId.replace(/[{}]/g, '').slice(0, 8)}</span>.
        </ModalDescription>
        {key && <code className="rounded-lg border border-border bg-hover p-3 font-mono text-sm break-all text-text-1 select-all">{key}</code>}
        {error && <p role="alert" className="text-sm text-destructive">{error}</p>}
      </div>
      <ModalActions>
        <Button variant="outlined" size="sm" onClick={onClose}>Close</Button>
        {key ? (
          <Button size="sm" icon={<Copy />} onClick={() => navigator.clipboard.writeText(key).then(() => toast('Copied.'))}>Copy key</Button>
        ) : (
          <Button size="sm" icon={<Eye />} isLoading={busy} onClick={show}>Show key</Button>
        )}
      </ModalActions>
    </Modal>
  )
}
