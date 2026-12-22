import { pauseAgentProtection } from '../../api/actions'
import { useHostAgentProtection, type HostAgentProtection } from '../../api/fleet'
import Badge, { type BadgeColor } from '../../components/Badge'
import Card from '../../components/Card'
import Toggle from '../../components/Toggle'
import { confirmAction } from '../../utils/feedback'
import { formatDateTime, formatRelative } from '../../utils/format'

const STATE: Record<HostAgentProtection['state'], { label: string; color: BadgeColor; text: string }> = {
  ok: { label: 'Protected', color: 'green', text: '' },
  watching: { label: 'Agent silent', color: 'yellow', text: 'MDM checks in but the agent does not report. If it stays silent for a quarter of an hour, Fleet sends the installer.' },
  reinstalling: { label: 'Installer sent', color: 'red', text: 'The agent stopped reporting. Fleet told Windows to install it again.' },
  not_back: { label: 'Agent not back', color: 'red', text: 'Fleet sent the installer as often as it does and the agent has not reported. Install it at the device.' },
}

// Windows devices: what agent protection is doing for this one, and IT's pause.
export default function AgentProtectionCard({ hostId, hostName, editable }: { hostId: number; hostName: string; editable: boolean }) {
  const q = useHostAgentProtection(hostId, true)
  const p = q.data
  // An older server has no such answer: no card.
  if (!p || !p.applies) return null

  const state = !p.enabled ? { label: 'Off', color: 'gray' as const, text: 'Agent protection is off. An admin turns it on under Settings > Agent protection.' }
    : p.paused ? { label: 'Paused', color: 'gray' as const, text: `Paused${p.paused_by ? ` by ${p.paused_by}` : ''}: a removed agent is not put back on this device.` }
    : STATE[p.state]

  const ask = (active: boolean) =>
    confirmAction({
      title: active ? `Protect ${hostName} again?` : `Pause protection on ${hostName}?`,
      description: active
        ? 'If its agent is removed while MDM stays connected, Fleet puts it back.'
        : 'For your own work on the device: its agent can be removed without Fleet putting it back, and open agent alerts for it are closed. Turn it on again when you are done.',
      confirmLabel: active ? 'Protect' : 'Pause',
      run: () => pauseAgentProtection(hostId, !active),
      done: active ? 'Protection is on for this device.' : 'Protection is paused for this device.',
    })

  return (
    <Card title="Agent protection" controls={<Badge color={state.color}>{state.label}</Badge>}>
      <div className="flex flex-col gap-3 text-sm text-text-2">
        {state.text && <p>{state.text}</p>}
        <dl className="grid grid-cols-[auto_1fr] gap-x-6 gap-y-1.5">
          <dt className="text-text-3">Agent last reported</dt>
          <dd className="text-text-1" title={formatDateTime(p.agent_seen_at)}>{p.agent_seen_at ? formatRelative(p.agent_seen_at) : 'never'}</dd>
          <dt className="text-text-3">MDM last checked in</dt>
          <dd className="text-text-1" title={formatDateTime(p.mdm_seen_at)}>{p.mdm_seen_at ? formatRelative(p.mdm_seen_at) : 'not seen yet'}</dd>
          {p.attempts > 0 && (
            <>
              <dt className="text-text-3">Installer sent</dt>
              <dd className="text-text-1">{p.attempts} {p.attempts === 1 ? 'time' : 'times'}</dd>
            </>
          )}
        </dl>
        {p.enabled && editable && <Toggle checked={!p.paused} onChange={ask} label={p.paused ? 'Paused for this device' : 'On for this device'} />}
      </div>
    </Card>
  )
}
