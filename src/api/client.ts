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

export async function api<T>(method: string, path: string, body?: unknown): Promise<T> {
  const token = getToken()
  const res = await fetch(BASE + path, {
    method,
    headers: {
      ...(body !== undefined ? { 'Content-Type': 'application/json' } : {}),
      ...(token ? { Authorization: `Bearer ${token}` } : {}),
    },
    body: body !== undefined ? JSON.stringify(body) : undefined,
  })
  const text = await res.text()
  let data: unknown = undefined
  try {
    data = text ? JSON.parse(text) : undefined
  } catch {
    // not JSON, e.g. the dev server's own error page
  }
  if (!res.ok) {
    if (res.status === 401 && path !== '/login') {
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
  return data as T
}
