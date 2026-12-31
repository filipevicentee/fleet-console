import { assistOverview, endAssist, endAssistOnTheWayOut, followAssist, startAssist, type AssistMode } from '../../api/assist'
import { ApiError } from '../../api/client'
import type { InputMessage } from './remoteInput'

// One session with a device, from asking to the end. Fleet only passes one message each way to bring the two sides
// together; picture, mouse and keyboard then go between this page and the device, encrypted.

export type DeviceState = { control: boolean; secure: boolean; screen: number; screens: { id: number; primary: boolean }[] }

export type AssistView = {
  phase: 'idle' | 'starting' | 'asking' | 'connecting' | 'live'
  message: string // how the last session ended
  stream: MediaStream | null
  device: DeviceState | null
  unstable: boolean
}

const ENDED: Record<string, string> = {
  declined: 'The person declined.',
  failed: 'The device could not share its screen.',
  expired: 'Nobody answered within a minute.',
  withdrawn: 'The request was withdrawn.',
  ended_by_it: 'The session was ended by another admin.',
  ended_by_device: 'The person ended the session.',
  viewer_lost: 'The session ended: this page was not heard from for a while.',
  device_lost: 'The session ended: the device is no longer answering.',
  too_long: 'The session ended after 8 hours, the longest one can last.',
}
const UNREACHABLE = 'This computer and the device could not reach each other.'
const CONNECT_WITHIN = 25_000
const IDLE: AssistView = { phase: 'idle', message: '', stream: null, device: null, unstable: false }

const wait = (ms: number) => new Promise((r) => setTimeout(r, ms))

// Fleet passes the offer on once, so it has to hold every address already.
const gathered = (pc: RTCPeerConnection) =>
  Promise.race([
    new Promise<void>((done) => {
      const look = () => pc.iceGatheringState === 'complete' && done()
      pc.addEventListener('icegatheringstatechange', look)
      look()
    }),
    wait(3000),
  ])

function parseState(data: unknown): DeviceState | null {
  try {
    const m = JSON.parse(String(data))
    if (m?.t !== 'state' || !Array.isArray(m.screens)) return null
    return { control: m.control === true, secure: m.secure === true, screen: Number(m.screen), screens: m.screens.map((s: { id: unknown; primary: unknown }) => ({ id: Number(s.id), primary: s.primary === true })) }
  } catch {
    return null
  }
}

export class AssistSession {
  private view = IDLE
  private listeners = new Set<() => void>()
  private hostId: number
  private id: number | null = null
  private pc: RTCPeerConnection | null = null
  private channel: RTCDataChannel | null = null
  private run = 0 // goes up with every start and end: a late answer then knows it is late

  constructor(hostId: number) {
    this.hostId = hostId
  }

  subscribe = (l: () => void) => {
    this.listeners.add(l)
    return () => this.listeners.delete(l)
  }
  current = () => this.view
  private set(next: Partial<AssistView>) {
    this.view = { ...this.view, ...next }
    this.listeners.forEach((l) => l())
  }

  start = async (mode: AssistMode) => {
    if (this.view.phase !== 'idle') return
    const run = ++this.run
    this.set({ ...IDLE, phase: 'starting' })
    try {
      const { ice_servers } = await assistOverview(this.hostId)
      if (run !== this.run) return
      const pc = this.connect(ice_servers, run)
      await pc.setLocalDescription(await pc.createOffer())
      await gathered(pc)
      if (run !== this.run) return
      const { id } = await startAssist(this.hostId, mode, pc.localDescription!.sdp)
      if (run !== this.run) {
        await endAssist(this.hostId, id) // left while Fleet was being asked
        return
      }
      this.id = id
      this.set({ phase: mode === 'ask' ? 'asking' : 'connecting' })
      await this.follow(id, run)
    } catch (e) {
      if (run === this.run) this.over(e instanceof Error ? e.message : 'The session could not be started.', true)
    }
  }

  private connect(iceServers: RTCIceServer[], run: number) {
    const pc = new RTCPeerConnection({ iceServers })
    this.pc = pc
    const video = pc.addTransceiver('video', { direction: 'recvonly' })
    // H264 first: far less work for the device.
    const codecs = RTCRtpReceiver.getCapabilities('video')?.codecs ?? []
    const h264 = codecs.filter((c) => c.mimeType === 'video/H264')
    if (h264.length) video.setCodecPreferences([...h264, ...codecs.filter((c) => c.mimeType !== 'video/H264')])

    const channel = pc.createDataChannel('control')
    this.channel = channel
    channel.onmessage = (e) => {
      const device = run === this.run && parseState(e.data)
      if (device) this.set({ device })
    }
    pc.ontrack = (e) => {
      if ('jitterBufferTarget' in e.receiver) e.receiver.jitterBufferTarget = 0 // the newest picture, not the smoothest
      if (run === this.run) this.set({ stream: new MediaStream([e.track]) })
    }
    pc.onconnectionstatechange = () => {
      if (run !== this.run) return
      if (pc.connectionState === 'connected') this.set({ phase: 'live', unstable: false })
      if (pc.connectionState === 'disconnected') this.set({ unstable: true })
      if (pc.connectionState === 'failed') this.over(this.view.phase === 'live' ? 'The connection to the device was lost.' : UNREACHABLE, true)
    }
    return pc
  }

  // Asks Fleet every second how it stands, which also tells Fleet that this page is still there.
  private async follow(id: number, run: number) {
    let answeredAt = 0
    while (run === this.run) {
      try {
        const s = await followAssist(this.hostId, id)
        if (run !== this.run) return
        if (s.status === 'ended') return this.over(ENDED[s.end_reason ?? ''] ?? 'The session ended.', false)
        if (s.status === 'live' && s.answer && !answeredAt) {
          answeredAt = Date.now()
          this.set({ phase: 'connecting' })
          await this.pc!.setRemoteDescription({ type: 'answer', sdp: s.answer })
        }
      } catch (e) {
        if (run !== this.run) return
        // Fleet out of reach for a moment does not matter to a picture that does not pass through it.
        if (!(e instanceof ApiError || e instanceof TypeError) || (e instanceof ApiError && e.status >= 400 && e.status < 500)) throw e
      }
      if (answeredAt && this.view.phase === 'connecting' && Date.now() - answeredAt > CONNECT_WITHIN) return this.over(UNREACHABLE, true)
      await wait(1000)
    }
  }

  send = (m: InputMessage | { t: 'screen'; id: number }) => {
    const c = this.channel
    // On a slow connection old moves are worth nothing; clicks and keys always go.
    if (c?.readyState !== 'open' || (m.t === 'move' && c.bufferedAmount > 16_000)) return
    c.send(JSON.stringify(m))
  }

  end = () => {
    if (this.view.phase !== 'idle') this.over('', true)
  }

  // The page is being closed or left.
  leave = () => {
    const id = this.id
    if (this.view.phase === 'idle') return
    this.over('', false)
    if (id) endAssistOnTheWayOut(this.hostId, id)
  }

  private over(message: string, tellFleet: boolean) {
    const id = this.id
    this.run++
    this.pc?.close()
    this.pc = this.channel = this.id = null
    this.set({ ...IDLE, message })
    if (tellFleet && id) endAssist(this.hostId, id).catch(() => {}) // else Fleet notices by itself
  }
}
