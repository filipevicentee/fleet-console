import { useEffect, useState } from 'react'
import { Copy, Eye, EyeOff, RefreshCw } from 'lucide-react'
import { Button } from '../../components/Button'
import Card from '../../components/Card'
import { formatDateTime, formatRelative } from '../../utils/format'
import type { DeviceDetails } from './sampleDevices'

const AUTO_HIDE_MS = 60_000

// BitLocker recovery key Fleet holds for this device. Every reveal is recorded under Alerts.
export default function RecoveryKeyCard({ device, onReplace }: { device: DeviceDetails; onReplace: () => void }) {
  const [shown, setShown] = useState(false)
  const key = device.recovery_key

  useEffect(() => {
    if (!shown) return
    const t = setTimeout(() => setShown(false), AUTO_HIDE_MS)
    return () => clearTimeout(t)
  }, [shown])

  return (
    <Card title="BitLocker recovery key">
      {key ? (
        <div className="flex flex-col gap-3">
          {/* TODO: POST …/recovery_key/reveal; the key is only fetched when shown. */}
          <div className={`flex flex-wrap gap-x-2 gap-y-1 rounded-lg border border-border bg-hover px-3 py-2.5 font-mono text-sm text-text-1 ${shown ? '' : 'blur-sm select-none'}`} aria-hidden={!shown}>
            {(shown ? key.key : '000000-000000-000000-000000-000000-000000-000000-000000').split('-').map((group, i) => (
              <span key={i}>{group}</span>
            ))}
          </div>
          <div className="text-xs text-text-3">
            Key ID {key.key_id.slice(0, 8)} · stored <span title={formatDateTime(key.stored_at)}>{formatRelative(key.stored_at)}</span>
          </div>
          <div className="flex flex-wrap gap-2">
            <Button size="sm" variant="outlined" icon={shown ? <EyeOff /> : <Eye />} onClick={() => setShown(!shown)}>
              {shown ? 'Hide key' : 'Show key'}
            </Button>
            <Button size="sm" variant="outlined" icon={<Copy />} disabled={!shown} onClick={() => navigator.clipboard.writeText(key.key)}>
              Copy key
            </Button>
            <Button size="sm" variant="outlined" icon={<RefreshCw />} onClick={onReplace}>
              Replace key
            </Button>
          </div>
        </div>
      ) : (
        <div className="flex flex-col items-start gap-3 text-sm text-text-3">
          Fleet holds no key for this device.
          <Button size="sm" onClick={onReplace}>Turn on BitLocker and store the key</Button>
        </div>
      )}
    </Card>
  )
}
