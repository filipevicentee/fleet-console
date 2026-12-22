// Talks to Fleet's REST API through the dev server's /api proxy.
const TOKEN_KEY = 'fleet-console-token'
const BASE = '/api/latest/fleet'

// Kept for this browser tab only: closing the tab signs out.
export const getToken = () => sessionStorage.getItem(TOKEN_KEY)
export const setToken = (token: string) => sessionStorage.setItem(TOKEN_KEY, token)
export const clearToken = () => sessionStorage.removeItem(TOKEN_KEY)

let onUnauthorized: () => void = () => {}
export const handleUnauthorized = (fn: () => void) => {
  onUnauthorized = fn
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
  const text = await res.text()
  let data: unknown = undefined
  try {
    data = text ? JSON.parse(text) : undefined
  } catch {
    // not JSON: a script's contents, or the dev server's own error page
  }
  if (!res.ok) {
    // Only the token kept here ends the session: not one that was only tried, or an older one's late answer.
    if (res.status === 401 && path !== '/login' && token === getToken()) {
      clearToken()
      onUnauthorized()
    }
    // Fleet answers {message, errors: [{name, reason}]}.
    const err = (data ?? {}) as { message?: string; errors?: { name?: string; reason?: string }[] }
    const fields: Record<string, string> = {}
    for (const e of err.errors ?? []) if (e.name && e.reason) fields[e.name] = e.reason
    const reason = err.errors?.find((e) => e.reason)?.reason
    throw new ApiError(res.status, reason || err.message || (res.status === 502 || res.status === 504 ? 'Fleet could not be reached.' : `Fleet answered ${res.status}.`), fields)
  }
  return { text, data }
}

export async function api<T>(method: string, path: string, body?: unknown, token?: string): Promise<T> {
  return (await request(method, path, body, token)).data as T
}

// For Fleet's answers that are not JSON, such as a saved script's contents.
export async function apiText(path: string): Promise<string> {
  return (await request('GET', path)).text
}
