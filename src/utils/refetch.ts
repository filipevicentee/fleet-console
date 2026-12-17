// A device refetch the way Fleet's own host page shows it: from the click (or from first seeing Fleet's
// "refetch_requested") the page asks again every 2 seconds, for up to a minute, while the device is online.
// Kept outside React so leaving the page and coming back carries on where it was.
export const REFETCH_POLL_MS = 2000
const WINDOW_MS = 60_000
const started = new Map<number, number>()
const gaveUp = new Set<number>()

type RefetchHost = { id: number; status: string; refetch_requested?: boolean }

export function refetchAsked(id: number) {
  started.set(id, Date.now())
  gaveUp.delete(id)
}

// Whether the page shows "Fetching" for this device now.
export function isFetching(h: RefetchHost) {
  if (!h.refetch_requested || h.status !== 'online') {
    started.delete(h.id)
    gaveUp.delete(h.id)
    return false
  }
  if (gaveUp.has(h.id)) return false
  if (!started.has(h.id)) started.set(h.id, Date.now())
  return Date.now() - started.get(h.id)! < WINDOW_MS
}

// How long until the minute is up (0 once it is).
export const refetchTimeLeft = (id: number) => Math.max(0, (started.get(id) ?? 0) + WINDOW_MS - Date.now())

export const refetchGiveUp = (id: number) => gaveUp.add(id)
