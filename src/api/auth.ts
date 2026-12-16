import { useQuery } from '@tanstack/react-query'
import { api, clearToken, getToken, setToken } from './client'

export type Me = { id: number; name: string; email: string; global_role: string | null; sso_enabled: boolean; api_only: boolean }

export async function login(email: string, password: string) {
  const res = await api<{ token: string; user: Me }>('POST', '/login', { email, password })
  setToken(res.token)
  return res.user
}

// An API token instead of a password, for accounts that sign in with SSO.
export async function signInWithToken(token: string) {
  setToken(token)
  try {
    return (await api<{ user: Me }>('GET', '/me')).user
  } catch (e) {
    clearToken()
    throw e
  }
}

export async function logout() {
  if (getToken()) await api('POST', '/logout').catch(() => {})
  clearToken()
}

export const useMe = () =>
  useQuery({ queryKey: ['me'], queryFn: async () => (await api<{ user: Me }>('GET', '/me')).user, staleTime: 5 * 60_000 })

export const canEdit = (me?: Me) => me?.global_role === 'admin' || me?.global_role === 'maintainer'
export const isAdmin = (me?: Me) => me?.global_role === 'admin'
