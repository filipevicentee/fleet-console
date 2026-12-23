import { useQuery } from '@tanstack/react-query'
import { api, clearToken, forgetSession, getToken, setToken } from './client'

export type Me = { id: number; name: string; email: string; global_role: string | null; sso_enabled: boolean; api_only: boolean; force_password_reset?: boolean }

// The session is not kept yet (see keepSession): with one of a person who still has to pick a new
// password (force_password_reset), Fleet refuses every other call.
export type Session = { token: string; user: Me }

// As in Fleet's own dashboard. Never sign out with an API-only user's key: that ends the key for whatever uses it.
export const API_ONLY = "API-only users can't sign in here: their keys are for scripts. Sign in with your own account."

export async function login(email: string, password: string): Promise<Session> {
  const res = await api<Partial<Session>>('POST', '/login', { email, password })
  if (!res.token || !res.user) throw new Error('Fleet sent you an email to finish signing in. The link in it opens Fleet itself, not this console.')
  if (res.user.api_only) {
    // This session is a new one, not the user's key, and Fleet would keep it for good.
    await api('POST', '/logout', undefined, res.token).catch(() => {})
    throw new Error(API_ONLY)
  }
  return { token: res.token, user: res.user }
}

export const keepSession = (s: Session) => setToken(s.token)

// The new password someone must pick at the first sign-in, or after an admin asked for one. The session stays good.
export async function setRequiredPassword(s: Session, password: string): Promise<Session> {
  const { user } = await api<{ user: Me }>('POST', '/perform_required_password_reset', { new_password: password }, s.token)
  return { token: s.token, user }
}

// An API token instead of a password, for accounts that sign in with SSO.
export async function signInWithToken(token: string) {
  const { user } = await api<{ user: Me }>('GET', '/me', undefined, token)
  if (user.api_only) throw new Error(API_ONLY)
  setToken(token)
  return user
}

export async function logout() {
  if (getToken()) await api('POST', '/logout').catch(() => {})
  clearToken()
}

export const useMe = () =>
  useQuery({
    queryKey: ['me'],
    queryFn: async () => {
      const { user } = await api<{ user: Me }>('GET', '/me')
      // Signed in before API-only users were turned away.
      if (user.api_only) {
        forgetSession('api-only')
        throw new Error(API_ONLY)
      }
      return user
    },
    staleTime: 5 * 60_000,
  })

export const canEdit = (me?: Me) => me?.global_role === 'admin' || me?.global_role === 'maintainer'
export const isAdmin = (me?: Me) => me?.global_role === 'admin'
