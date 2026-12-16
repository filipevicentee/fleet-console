import { useEffect, useState } from 'react'
import { Copy, Eye, EyeOff, RefreshCw } from 'lucide-react'
import { runRecoveryKeyScript } from '../../api/actions'
import { revealRecoveryKey, useRecoveryKey } from '../../api/fleet'
import { runAction } from '../../utils/feedback'
import { Button } from '../../components/Button'
import Card from '../../components/Card'
import { formatDateTime, formatRelative } from '../../utils/format'

const AUTO_HIDE_MS = 60_000
const BLANK = '000000-000000-000000-000000-000000-000000-000000-000000'

// BitLocker recovery key Fleet holds for this device. Every reveal is recorded under Alerts.
// While the device is locked its key must stay as it is: the key is what opens it.
export default function RecoveryKeyCard({ hostId, canReveal, onReplace, locked }: { hostId: number; canReveal: boolean; onReplace: () => void; locked: boolean }) {
  const status = useRecoveryKey(hostId, true)
  const [revealed, setRevealed] = useState<string | null>(null)
  const [error, setError] = useState('')
  const [busy, setBusy] = useState(false)
  const keys = status.data?.keys ?? []
  const key = keys[keys.length - 1]

  useEffect(() => {
    if (!revealed) return
    const t = setTimeout(() => setRevealed(null), AUTO_HIDE_MS)
    return () => clearTimeout(t)
  }, [revealed])

  const show = async () => {
    setError('')
    setBusy(true)
    try {
      const res = await revealRecoveryKey(hostId)
      const match = res.keys?.find((k) => k.recovery_key_id === key?.recovery_key_id) ?? res.keys?.[0]
      setRevealed(match?.recovery_password ?? null)
    } catch (e) {
      setError(e instanceof Error ? e.message : 'The key could not be shown.')
    } finally {
      setBusy(false)
    }
  }

  return (
    <Card title="BitLocker recovery key">
      {status.isPending ? (
        <span className="text-sm text-text-3">Loading…</span>
      ) : status.error ? (
        <span className="text-sm text-destructive">{status.error.message}</span>
      ) : key ? (
        <div className="flex flex-col gap-3">
          <div className={`flex flex-wrap gap-x-2 gap-y-1 rounded-lg border border-border bg-hover px-3 py-2.5 font-mono text-sm text-text-1 ${revealed ? '' : 'blur-sm select-none'}`} aria-hidden={!revealed}>
            {(revealed ?? BLANK).split('-').map((group, i) => (
              <span key={i}>{group}</span>
            ))}
          </div>
          <div className="text-xs text-text-3">
            Key ID {key.recovery_key_id.replace(/[{}]/g, '').slice(0, 8)} · stored <span title={formatDateTime(key.stored_at)}>{formatRelative(key.stored_at)}</span>
            {!key.confirmed && ' · not confirmed yet'}
            {keys.length > 1 && ' · being replaced'}
          </div>
          {error && <span className="text-sm text-destructive">{error}</span>}
          <div className="flex flex-wrap gap-2">
            {canReveal && (
              <Button size="sm" variant="outlined" icon={revealed ? <EyeOff /> : <Eye />} isLoading={busy} onClick={revealed ? () => setRevealed(null) : show}>
                {revealed ? 'Hide key' : 'Show key'}
              </Button>
            )}
            <Button size="sm" variant="outlined" icon={<Copy />} disabled={!revealed} onClick={() => revealed && navigator.clipboard.writeText(revealed)}>
              Copy key
            </Button>
            {canReveal && (
              <Button size="sm" variant="outlined" icon={<RefreshCw />} disabled={status.data?.busy || locked} onClick={onReplace}>
                Replace key
              </Button>
            )}
          </div>
        </div>
      ) : (
        <div className="flex flex-col items-start gap-3 text-sm text-text-3">
          Fleet holds no key for this device.
          {canReveal && (
            <Button size="sm" disabled={status.data?.busy || locked} onClick={() => runAction(() => runRecoveryKeyScript(hostId, false), 'The device turns BitLocker on and sends its key when it is next online.')}>
              Turn on BitLocker and store the key
            </Button>
          )}
        </div>
      )}
    </Card>
  )
}
