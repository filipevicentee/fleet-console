// The admin's mouse and keyboard, as messages for the device (Indie Services, remote_control.dart).
//
// Text goes as the characters themselves, not as keys: both sides may have different keyboards (a Mac and a PC, or
// two languages). It is read from an invisible text box over the picture, so accents, AltGr and input methods work as
// they do everywhere. Everything else (Enter, arrows, Ctrl+C) goes as keys that are held and let go.

export type InputMessage =
  | { t: 'move'; x: number; y: number }
  | { t: 'button'; b: number; down: boolean; x: number; y: number }
  | { t: 'wheel'; v: number; h: number; x: number; y: number }
  | { t: 'key'; k: string; down: boolean }
  | { t: 'text'; s: string }
  | { t: 'release' }

const MODIFIERS = new Set(['Shift', 'Control', 'Alt', 'Meta'])
const LONGEST_TEXT = 400 // the device takes 500
const isMac = () => /Mac|iPhone|iPad/.test(navigator.platform)

// box: the text box over the picture. enabled: false while the person has turned control off.
export function attachInput(box: HTMLTextAreaElement, video: HTMLVideoElement, enabled: () => boolean, send: (m: InputMessage) => void) {
  const mac = isMac()
  const stop = new AbortController()
  const { signal } = stop

  // Where on the device's screen, from 0 to 1. The picture keeps its shape, so there may be bars beside it.
  const spot = (e: MouseEvent) => {
    const r = video.getBoundingClientRect()
    const scale = Math.min(r.width / video.videoWidth, r.height / video.videoHeight)
    const [w, h] = [video.videoWidth * scale, video.videoHeight * scale]
    const part = (at: number, size: number) => Math.min(1, Math.max(0, at / size))
    return { x: part(e.clientX - r.left - (r.width - w) / 2, w), y: part(e.clientY - r.top - (r.height - h) / 2, h) }
  }
  const ready = () => enabled() && video.videoWidth > 0

  // Moves and wheel turns come faster than the picture: one of each per frame, the newest place and the whole turn.
  let place: { x: number; y: number } | null = null
  let moved = false
  let turn = { v: 0, h: 0 }
  let frame = 0
  const flush = () => {
    frame = 0
    if (!place || !ready()) return
    if (moved) send({ t: 'move', ...place })
    moved = false
    const [v, h] = [Math.trunc(turn.v), Math.trunc(turn.h)]
    if (v || h) send({ t: 'wheel', v, h, ...place })
    turn = { v: turn.v - v, h: turn.h - h }
  }
  const soon = () => { frame ||= requestAnimationFrame(flush) }

  const pressed = new Set<number>()
  window.addEventListener('mousemove', (e) => {
    if (!ready() || (e.target !== box && !pressed.size)) return
    place = spot(e)
    moved = true
    soon()
  }, { signal })
  box.addEventListener('mousedown', (e) => {
    e.preventDefault()
    box.focus()
    if (!ready() || e.button > 2) return
    place = spot(e)
    moved = false
    pressed.add(e.button)
    matchModifiers(e)
    send({ t: 'button', b: e.button, down: true, ...place })
  }, { signal })
  // Also when let go outside the picture.
  window.addEventListener('mouseup', (e) => {
    if (!pressed.delete(e.button) || !ready()) return
    place = spot(e)
    moved = false
    send({ t: 'button', b: e.button, down: false, ...place })
  }, { signal })
  box.addEventListener('contextmenu', (e) => e.preventDefault(), { signal })
  box.addEventListener('wheel', (e) => {
    e.preventDefault()
    if (!ready()) return
    // Windows counts 120 for a notch, and up as positive. Browsers say 100 pixels, 3 lines or 1 page, down positive.
    const unit = e.deltaMode === 0 ? 1.2 : e.deltaMode === 1 ? 40 : 120
    place = spot(e)
    turn = { v: turn.v - e.deltaY * unit, h: turn.h + e.deltaX * unit }
    soon()
  }, { signal, passive: false })

  const held = new Map<string, string>() // by the key's place on this keyboard: what the device was told
  let accent = false // an accent was typed that waits for its letter
  const key = (k: string, down: boolean) => send({ t: 'key', k, down })
  const press = (code: string, k: string) => {
    const before = held.get(code)
    if (before !== undefined && before !== k) key(before, false) // Shift let go in between: another character
    held.set(code, k)
    key(k, true)
  }
  const letGo = () => {
    if (held.size || pressed.size) send({ t: 'release' })
    held.clear()
    pressed.clear()
    accent = false
  }
  // Shift, Ctrl and Alt as they are now: one may have been pressed or let go while the page was not listening.
  const matchModifiers = (e: MouseEvent | KeyboardEvent) => {
    if (e.getModifierState('AltGraph')) return
    for (const [name, down] of [['Shift', e.shiftKey], ['Control', e.ctrlKey], ['Alt', e.altKey && !mac]] as const) {
      const codes = [`${name}Left`, `${name}Right`].filter((c) => held.has(c))
      if (down && !codes.length) press(`${name}Left`, `${name}Left`)
      if (!down) codes.forEach((c) => { held.delete(c); key(c, false) })
    }
  }

  box.addEventListener('keydown', (e) => {
    if (e.isComposing || e.key === 'Process') return
    if (!enabled()) return
    if (e.key === 'Dead') {
      accent = true
      return
    }
    // Windows sends AltGr as Ctrl and Alt: the Ctrl that came just before was not meant.
    if (e.key === 'AltGraph') {
      e.preventDefault()
      if (held.delete('ControlLeft')) key('ControlLeft', false)
      return
    }
    if (MODIFIERS.has(e.key)) {
      e.preventDefault()
      // A Mac's Option writes characters, and its Cmd stands for Ctrl: they go along with the next key, below.
      if (e.repeat || (mac && (e.key === 'Alt' || e.key === 'Meta'))) return
      press(e.code, e.code)
      return
    }
    const afterAccent = accent
    accent = false
    const text = [...e.key].length === 1
    const altGr = e.getModifierState('AltGraph')
    const shortcut = (!altGr && (e.ctrlKey || (e.altKey && !mac))) || e.metaKey
    // The browser puts it in the text box; it is sent from there. A space is a key too: it presses buttons.
    if (text && !shortcut && (e.key !== ' ' || afterAccent)) return
    e.preventDefault()
    if (!(mac && e.metaKey)) matchModifiers(e)
    // The number block with Num Lock off says Numpad7 for Home.
    const pad = /^Numpad(\d|Decimal)$/.test(e.code)
    const k = text && e.key !== ' ' ? e.key.toLowerCase() : pad ? e.key : e.code
    const along = mac && e.metaKey ? 'ControlLeft' : mac && e.altKey ? 'AltLeft' : null
    if (along) {
      // A Mac's browser does not say when a key is let go while Cmd is held.
      key(along, true)
      key(k, true)
      key(k, false)
      key(along, false)
      return
    }
    press(e.code, k)
  }, { signal })
  box.addEventListener('keyup', (e) => {
    if (mac && e.key === 'Meta') return letGo() // and nothing was said about keys let go meanwhile
    if (MODIFIERS.has(e.key)) matchModifiers(e)
    const k = held.get(e.code)
    if (k === undefined) return
    e.preventDefault()
    held.delete(e.code)
    key(k, false)
  }, { signal })

  const typed = () => {
    const text = box.value
    box.value = ''
    if (!text || !enabled()) return
    const all = [...text]
    for (let i = 0; i < all.length; i += LONGEST_TEXT / 2) send({ t: 'text', s: all.slice(i, i + LONGEST_TEXT / 2).join('') })
  }
  box.addEventListener('input', (e) => { if (!(e as InputEvent).isComposing) typed() }, { signal })
  box.addEventListener('compositionend', typed, { signal })
  // Whatever happens elsewhere, no key stays down on the device.
  box.addEventListener('blur', letGo, { signal })
  window.addEventListener('blur', letGo, { signal })

  return () => {
    letGo()
    cancelAnimationFrame(frame)
    stop.abort()
  }
}
