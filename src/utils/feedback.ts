// Results of actions started from menus and dialogs, shown for a few seconds at the bottom right,
// and the "are you sure?" step before one. Both live in Root, so any page can use them.

type ToastAction = { label: string; run: () => void }
type Toast = { id: number; text: string; error: boolean; action?: ToastAction }
export type { Toast }
let toasts: Toast[] = []
let nextId = 1
const toastListeners = new Set<() => void>()
export const setToasts = (next: Toast[]) => {
  toasts = next
  toastListeners.forEach((l) => l())
}

// With an action ("Undo") it stays long enough to be used.
export function toast(text: string, error = false, action?: ToastAction) {
  const id = nextId++
  setToasts([...toasts, { id, text, error, action }])
  setTimeout(() => setToasts(toasts.filter((t) => t.id !== id)), action ? 12_000 : error ? 8000 : 4000)
}

export const toastError = (err: unknown) => toast(err instanceof Error ? err.message : 'Something went wrong.', true)

type Confirm = { title: string; description: string; confirmLabel?: string; keepLabel?: string; run: () => Promise<unknown>; done?: string }
let pending: Confirm | null = null
const confirmListeners = new Set<() => void>()
export const setPending = (c: Confirm | null) => {
  pending = c
  confirmListeners.forEach((l) => l())
}

// Asks first; on yes runs the action and says how it went (`done` as a toast).
export const confirmAction = (c: Confirm) => setPending(c)

// Runs an action straight away and says how it went.
export async function runAction(run: () => Promise<unknown>, done?: string) {
  try {
    await run()
    if (done) toast(done)
    return true
  } catch (err) {
    toastError(err)
    return false
  }
}

const subscribe = (set: Set<() => void>) => (l: () => void) => {
  set.add(l)
  return () => set.delete(l)
}
export const subscribeToasts = subscribe(toastListeners)
export const subscribeConfirm = subscribe(confirmListeners)
export const currentToasts = () => toasts
export const currentConfirm = () => pending

// The "Change group" window, for one device or several.
let moving: number[] | null = null
const movingListeners = new Set<() => void>()
export const changeGroup = (hostIds: number[] | null) => {
  moving = hostIds
  movingListeners.forEach((l) => l())
}
export const subscribeMoving = subscribe(movingListeners)
export const currentMoving = () => moving

// The "Run script" window, for one device or several. With a text it opens on a one-time script.
type Scripting = { hostIds: number[]; text?: string }
let scripting: Scripting | null = null
const scriptingListeners = new Set<() => void>()
export const askRunScript = (next: Scripting | null) => {
  scripting = next
  scriptingListeners.forEach((l) => l())
}
export const subscribeScripting = subscribe(scriptingListeners)
export const currentScripting = () => scripting

// For devices in onboarding: handing over one or several, the day that is to happen, and the names of an account.
export type HandOverDevice = { id: number; display_name: string; platform: string; status: string }
type OnboardingWindow = { kind: 'hand_over'; devices: HandOverDevice[] } | { kind: 'date'; hostIds: number[] } | { kind: 'name'; hostId: number }
let onboarding: OnboardingWindow | null = null
const onboardingListeners = new Set<() => void>()
export const showOnboardingWindow = (next: OnboardingWindow | null) => {
  onboarding = next
  onboardingListeners.forEach((l) => l())
}
export const subscribeOnboarding = subscribe(onboardingListeners)
export const currentOnboarding = () => onboarding

// Something Fleet shows only once (an API-only user's key): stays until closed, with a copy button.
type Secret = { title: string; text: string; note: string }
let secret: Secret | null = null
const secretListeners = new Set<() => void>()
export const showSecret = (s: Secret | null) => {
  secret = s
  secretListeners.forEach((l) => l())
}
export const subscribeSecret = subscribe(secretListeners)
export const currentSecret = () => secret
