import { useEffect, useRef, useState, useSyncExternalStore, type ReactNode } from 'react'
import { getRouteApi } from '@tanstack/react-router'
import { Maximize, MonitorOff, MonitorUp, PhoneOff } from 'lucide-react'
import { endAssist, useAssistOverview, type AssistMode, type AssistOverview } from '../../api/assist'
import { useHost } from '../../api/fleet'
import { refresh } from '../../api/queryClient'
import Badge from '../../components/Badge'
import { Button } from '../../components/Button'
import Card from '../../components/Card'
import { DetailHeader, DetailState } from '../../components/Detail'
import EmptyState from '../../components/EmptyState'
import SegmentedControl from '../../components/SegmentedControl'
import Spinner from '../../components/Spinner'
import { runAction } from '../../utils/feedback'
import { AssistSession, type AssistView } from './assistSession'
import { attachInput } from './remoteInput'

const route = getRouteApi('/devices/$id/assist')

function Way({ title, text, action, disabled, onStart }: { title: string; text: string; action: string; disabled: boolean; onStart: () => void }) {
  return (
    <Card title={title} controls={<Button size="sm" disabled={disabled} onClick={onStart}>{action}</Button>}>
      <span className="text-sm text-text-3">{text}</span>
    </Card>
  )
}

// Before a session: whether one is possible, and the two ways to start it.
function Start({ hostId, overview, message, onStart }: { hostId: number; overview: AssistOverview; message: string; onStart: (mode: AssistMode) => void }) {
  if (!overview.supported) return <EmptyState bordered icon={<MonitorOff className="size-5" strokeWidth={1.5} />} title="Not on this device" description="Remote assist works on Windows devices only for now." />
  const { open } = overview
  const ready = overview.app_ready && !open
  return (
    <div className="flex max-w-3xl flex-col gap-4">
      {message && <p role="status" className="text-sm text-text-1">{message}</p>}
      {open ? (
        <Card
          title={open.mine ? 'You already have a session open' : `${open.by} has a session open`}
          controls={<Button size="sm" variant="red-outlined" onClick={() => runAction(async () => { await endAssist(hostId, open.id); await refresh(['host', hostId, 'assist']) }, 'Session ended.')}>End it</Button>}
        >
          <span className="text-sm text-text-3">A device can have one at a time.</span>
        </Card>
      ) : !overview.app_ready ? (
        <p className="text-sm text-text-3">Indie Services is not running on this device. It starts when someone signs in.</p>
      ) : null}
      <div className="grid gap-4 md:grid-cols-2">
        <Way title="Ask first" action="Ask" disabled={!ready} onStart={() => onStart('ask')} text="The person at the device must accept within a minute." />
        <Way title="Connect directly" action="Connect" disabled={!ready} onStart={() => onStart('direct')} text="Starts by itself. The person still sees that you are connected, and can stop it." />
      </div>
    </div>
  )
}

// Over the picture, for what the picture itself does not say.
const Note = ({ children }: { children: ReactNode }) => (
  <div role="status" className="pointer-events-none absolute inset-x-0 bottom-4 z-10 mx-auto w-fit max-w-[90%] rounded-lg bg-black/75 px-3 py-2 text-center text-sm text-white">{children}</div>
)

function Screen({ session, view }: { session: AssistSession; view: AssistView }) {
  const video = useRef<HTMLVideoElement>(null)
  const box = useRef<HTMLTextAreaElement>(null)
  const { stream, device } = view

  useEffect(() => {
    if (video.current) video.current.srcObject = stream
  }, [stream])
  useEffect(() => {
    if (!box.current || !video.current) return
    box.current.focus()
    return attachInput(box.current, video.current, () => session.current().device?.control ?? false, session.send)
  }, [session])

  return (
    <>
      <video ref={video} autoPlay playsInline muted className="absolute inset-0 size-full object-contain" />
      <textarea
        ref={box} aria-label="The device's screen" autoComplete="off" autoCorrect="off" autoCapitalize="off" spellCheck={false}
        className={`absolute inset-0 size-full resize-none opacity-0 outline-none ${device?.control ? 'cursor-default' : 'cursor-not-allowed'}`}
      />
      {device?.secure ? (
        <Note>Windows is showing an administrator prompt or the lock screen. Only the person at the device can see and use it.</Note>
      ) : view.unstable ? (
        <Note>The connection is unstable…</Note>
      ) : null}
    </>
  )
}

const WAITING: Partial<Record<AssistView['phase'], string>> = {
  starting: 'Starting…',
  asking: 'Waiting for the person to accept…',
  connecting: 'Connecting…',
}

export default function AssistPage() {
  const id = Number(route.useParams().id)
  // Another device is another page, with a session of its own.
  return <Assist key={id} id={id} />
}

function Assist({ id }: { id: number }) {
  const host = useHost(id)
  const [session] = useState(() => new AssistSession(id))
  const view = useSyncExternalStore(session.subscribe, session.current)
  const idle = view.phase === 'idle'
  const live = view.phase === 'live'
  const overview = useAssistOverview(id, idle)
  const frame = useRef<HTMLDivElement>(null)

  useEffect(() => {
    window.addEventListener('pagehide', session.leave)
    return () => {
      window.removeEventListener('pagehide', session.leave)
      session.leave()
    }
  }, [session])
  // Ctrl+W meant for the device would close this tab: the browser asks first.
  useEffect(() => {
    if (!live) return
    const ask = (e: BeforeUnloadEvent) => e.preventDefault()
    window.addEventListener('beforeunload', ask)
    return () => window.removeEventListener('beforeunload', ask)
  }, [live])

  const crumb = [{ label: 'Devices', to: '/devices' as const }, { label: host.data?.display_name ?? 'Device', to: '/devices/$id' as const, params: { id: String(id) } }]
  if (!host.data) return <DetailState crumb={crumb[0]} query={host} noun="device" />
  if (idle && !overview.data) return <DetailState crumb={crumb} query={overview} noun="device" />

  const fullScreen = async () => {
    await frame.current?.requestFullscreen().catch(() => {})
    // Alt+Tab, the Windows key and Esc then go to the device too, in browsers that know how.
    const { keyboard } = navigator as Navigator & { keyboard?: { lock?: () => Promise<void> } }
    await keyboard?.lock?.().catch(() => {})
    frame.current?.querySelector('textarea')?.focus()
  }
  const { device } = view
  const screens = device?.screens ?? []

  return (
    <div className={`flex flex-col gap-4 p-6 ${idle ? '' : 'h-full min-h-96'}`}>
      <DetailHeader
        crumb={crumb}
        title="Remote assist"
        badges={live && (device?.control === false ? <Badge color="yellow">View only</Badge> : <Badge color="green">Connected</Badge>)}
        subtitle={live && device?.control === false ? 'The person turned off your mouse and keyboard. Only they can turn them back on.' : host.data.display_name}
        actions={!idle && (
          <>
            {live && screens.length > 1 && (
              <SegmentedControl
                label="Screen" value={String(device?.screen)} onChange={(s) => session.send({ t: 'screen', id: Number(s) })}
                options={screens.map((s, i) => ({ value: String(s.id), label: `Screen ${i + 1}` }))}
              />
            )}
            {live && <Button size="sm" variant="outlined" icon={<Maximize />} title="Shortcuts like Alt+Tab then go to the device too. Hold Esc to leave." onClick={fullScreen}>Full screen</Button>}
            <Button size="sm" variant="red" icon={<PhoneOff />} onClick={session.end}>{live ? 'End' : 'Cancel'}</Button>
          </>
        )}
      />
      {idle ? (
        overview.data && <Start hostId={id} overview={overview.data} message={view.message} onStart={session.start} />
      ) : live ? (
        <div ref={frame} className="relative min-h-0 flex-1 overflow-hidden rounded-2xl bg-black">
          <Screen session={session} view={view} />
        </div>
      ) : (
        <div role="status" className="flex min-h-0 flex-1 flex-col items-center justify-center gap-4 rounded-2xl border border-border text-sm text-text-3">
          {view.phase === 'asking' ? <MonitorUp className="size-6" strokeWidth={1.5} /> : <Spinner size={24} color="currentColor" />}
          {WAITING[view.phase]}
        </div>
      )}
    </div>
  )
}
