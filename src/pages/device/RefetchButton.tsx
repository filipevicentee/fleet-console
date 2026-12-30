import { useEffect, useRef } from 'react'
import { RefreshCw } from 'lucide-react'
import { refetchHosts } from '../../api/actions'
import type { HostDetails } from '../../api/fleet'
import { refresh } from '../../api/queryClient'
import { Button } from '../../components/Button'
import Spinner from '../../components/Spinner'
import { runAction, toast } from '../../utils/feedback'
import { isFetching, refetchGiveUp, refetchTimeLeft } from '../../utils/refetch'

// Like Fleet's: once clicked it shows "Fetching" until the device has sent fresh details (also after
// leaving the page and coming back), and cannot be clicked meanwhile. An offline device cannot be asked.
export default function RefetchButton({ host }: { host: HostDetails }) {
  const fetching = isFetching(host)
  const was = useRef(fetching)

  // After a minute without an answer, stop and say so, as Fleet does.
  useEffect(() => {
    if (!fetching) return
    const t = setTimeout(() => {
      refetchGiveUp(host.id)
      toast('The device has not sent fresh details yet. Try again later.', true)
      void refresh(['host', host.id])
    }, refetchTimeLeft(host.id))
    return () => clearTimeout(t)
  }, [fetching, host.id])

  // Done: what hangs off the details (software, users, policies) is read again too.
  useEffect(() => {
    if (was.current && !fetching && !host.refetch_requested) void refresh(['host', host.id], ['hosts', 'onboarding'])
    was.current = fetching
  }, [fetching, host.id, host.refetch_requested])

  const offline = host.status !== 'online'
  if (fetching) {
    return (
      <span aria-live="polite" className="flex h-8 shrink-0 items-center gap-2.5 rounded-lg border border-border px-3 text-sm text-text-3">
        <Spinner size={16} color="currentColor" />
        Fetching
      </span>
    )
  }
  return (
    <Button
      variant="outlined"
      size="sm"
      icon={<RefreshCw />}
      disabled={offline}
      title={offline ? 'An offline device cannot be asked for fresh details.' : undefined}
      onClick={() => runAction(() => refetchHosts([host.id]))}
    >
      Refetch
    </Button>
  )
}
