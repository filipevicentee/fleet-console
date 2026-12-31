// Talks to Fleet's REST API through the dev server's /api proxy.
const TOKEN_KEY = 'fleet-console-token'
const BASE = '/api/latest/fleet'

// Kept for every tab of this browser, for 5 days: what Fleet's own dashboard does. Stored as "<until>:<token>".
const KEEP_MS = 5 * 24 * 60 * 60_000
export const getToken = () => {
  const [, until, token] = /^(\d+):(.+)$/.exec(localStorage.getItem(TOKEN_KEY) ?? '') ?? []
  return token && Number(until) > Date.now() ? token : null
}
export const setToken = (token: string) => localStorage.setItem(TOKEN_KEY, `${Date.now() + KEEP_MS}:${token}`)
export const clearToken = () => localStorage.removeItem(TOKEN_KEY)

// Someone signed in or out in another tab (the browser tells only the other ones; no key = everything was cleared).
export const onSessionChangedElsewhere = (fn: () => void) =>
  window.addEventListener('storage', (e) => {
    if (e.key === TOKEN_KEY || e.key === null) fn()
  })

// Why someone is back at the sign-in page, when that needs saying.
export type SignedOutReason = 'api-only' | 'new-password'
let onUnauthorized: (why?: SignedOutReason) => void = () => {}
export const handleUnauthorized = (fn: (why?: SignedOutReason) => void) => {
  onUnauthorized = fn
}
// Forgets the session in this browser without ending it in Fleet.
export const forgetSession = (why?: SignedOutReason) => {
  clearToken()
  onUnauthorized(why)
}

export class ApiError extends Error {
  status: number
  fields: Record<string, string>
  constructor(status: number, message: string, fields: Record<string, string> = {}) {
    super(message)
    this.status = status
    this.fields = fields
  }
}

type Query = Record<string, string | number | boolean | undefined | null>

export const withQuery = (path: string, query: Query = {}) => {
  const params = new URLSearchParams()
  for (const [k, v] of Object.entries(query)) if (v !== undefined && v !== null && v !== '') params.set(k, String(v))
  const qs = params.toString()
  return qs ? `${path}?${qs}` : path
}

// token: another one than the signed-in user's (picking a new password at the first sign-in).
async function request(method: string, path: string, body?: unknown, token = getToken()) {
  const res = await fetch(BASE + path, {
    method,
    headers: {
      // A form (file upload) sets its own content type with the part boundary.
      ...(body !== undefined && !(body instanceof FormData) ? { 'Content-Type': 'application/json' } : {}),
      ...(token ? { Authorization: `Bearer ${token}` } : {}),
    },
    body: body instanceof FormData ? body : body !== undefined ? JSON.stringify(body) : undefined,
  })
  const bytes = new Uint8Array(await res.arrayBuffer())
  const text = new TextDecoder().decode(bytes)
  let data: unknown = undefined
  try {
    data = text ? JSON.parse(text) : undefined
  } catch {
    // not JSON: a script's contents, or the dev server's own error page
  }
  if (!res.ok) {
    // Only the token kept here ends the session: not one that was only tried, or an older one's late answer.
    if (res.status === 401 && path !== '/login' && token === getToken()) {
      forgetSession()
    }
    // Fleet answers {message, errors: [{name, reason}]}.
    const err = (data ?? {}) as { message?: string; errors?: { name?: string; reason?: string }[] }
    const fields: Record<string, string> = {}
    for (const e of err.errors ?? []) if (e.name && e.reason) fields[e.name] = e.reason
    const reason = err.errors?.find((e) => e.reason)?.reason
    throw new ApiError(res.status, reason || err.message || (res.status === 502 || res.status === 504 ? 'Fleet could not be reached.' : `Fleet answered ${res.status}.`), fields)
  }
  return { bytes, text, data }
}

export async function api<T>(method: string, path: string, body?: unknown, token?: string): Promise<T> {
  return (await request(method, path, body, token)).data as T
}

// For Fleet's answers that are not JSON, such as a saved script's contents.
export async function apiText(path: string): Promise<string> {
  return (await request('GET', path)).text
}
// The same, exactly as it is stored: for files that are saved again.
export async function apiBytes(path: string) {
  return (await request('GET', path)).bytes
}

// For a page that is being closed: the browser still sends this, and nobody is left to read the answer.
export function tellOnTheWayOut(path: string) {
  void fetch(BASE + path, { method: 'POST', keepalive: true, headers: { Authorization: `Bearer ${getToken() ?? ''}` } }).catch(() => {})
}
