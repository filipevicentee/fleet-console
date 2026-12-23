import { useState } from 'react'
import { useMutation } from '@tanstack/react-query'
import { Play } from 'lucide-react'
import { testPolicy } from '../api/actions'
import { platformLabel, useAllHosts, useLiveReportsOff } from '../api/fleet'
import Badge from './Badge'
import { Button } from './Button'
import Dropdown from './Dropdown'

// Asks one online device a policy's query and says whether it would pass. Saves nothing and starts no script.
export default function PolicyTest({ query, platforms }: { query: string; platforms: string[] }) {
  const hosts = useAllHosts(true, 30_000)
  const off = useLiveReportsOff()
  const [picked, setPicked] = useState<number | null>(null)
  const test = useMutation({ mutationFn: (v: { hostId: number; query: string }) => testPolicy(v.hostId, v.query) })

  const online = (hosts.data ?? []).filter((h) => h.status === 'online' && platforms.includes(h.platform)).sort((a, b) => a.display_name.localeCompare(b.display_name))
  const device = online.find((h) => h.id === picked)
  const asked = query.trim()

  // An answer only counts for the query and the device it was asked with.
  const current = !!device && test.variables?.hostId === device.id
  const stale = current && test.variables?.query !== asked
  const answer = current && !stale ? test.data : undefined

  return (
    <div className="flex flex-col gap-1.5">
      <span className="text-sm text-text-1">Test it on a device</span>
      <div className="flex flex-wrap items-center gap-3">
        <div className="w-72 max-w-full">
          <Dropdown
            searchable
            placeholder="Pick an online device"
            options={online.map((h) => ({ value: h.id, label: h.display_name }))}
            value={device?.id ?? ''}
            onChange={(v) => setPicked(Number(v))}
          />
        </div>
        <Button size="sm" variant="outlined" icon={<Play />} isLoading={test.isPending} disabled={off || !device || !asked} onClick={() => device && test.mutate({ hostId: device.id, query: asked })}>
          Test
        </Button>
        <span role="status" className="flex min-w-0 flex-wrap items-center gap-2 text-sm text-text-3">
          {off ? 'Live reports are off, so nothing can be tested. An admin turns them on under Settings, Advanced.'
            : hosts.error ? `Could not load the devices: ${hosts.error.message}`
            : hosts.isPending ? 'Loading the devices…'
            : !platforms.length ? 'Tick a platform first.'
            : !online.length ? `No ${platforms.map(platformLabel).join(' or ')} device is online.`
            : test.isPending ? 'Asking the device. This takes up to 25 seconds.'
            : stale ? 'The query changed since the last test.'
            : current && test.error ? <span className="text-destructive">{test.error.message}</span>
            : answer && 'problem' in answer ? <><Badge color="yellow">No result</Badge> {answer.problem}</>
            : answer?.passes ? <><Badge color="green">Passes</Badge> The query found something on {device?.display_name}.</>
            : answer ? <><Badge color="red">Fails</Badge> The query found nothing on {device?.display_name}.</>
            : ''}
        </span>
      </div>
      <p className="text-xs text-text-3">Nothing is saved, and nothing is started on the device.</p>
    </div>
  )
}
