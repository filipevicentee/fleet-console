import { useQuery } from '@tanstack/react-query'
import { api, tellOnTheWayOut } from './client'

// ask: the person at the device must accept. direct: it starts by itself.
export type AssistMode = 'ask' | 'direct'

export type AssistOverview = {
  supported: boolean
  app_ready: boolean // Indie Services is running there, with someone signed in
  open: { id: number; mode: AssistMode; status: 'asking' | 'live'; by: string; mine: boolean } | null
  ice_servers: RTCIceServer[]
}
export type AssistFollow = { status: 'asking' | 'live' | 'ended'; end_reason?: string; answer?: string; expires_in?: number }

const path = (hostId: number, id?: number) => `/custom/hosts/${hostId}/assist${id ? `/${id}` : ''}`

export const assistOverview = (hostId: number) => api<AssistOverview>('GET', path(hostId))
export const useAssistOverview = (hostId: number, enabled: boolean) =>
  useQuery({ queryKey: ['host', hostId, 'assist'], queryFn: () => assistOverview(hostId), enabled, refetchInterval: 5000, staleTime: 0, gcTime: 0 })

export const startAssist = (hostId: number, mode: AssistMode, offer: string) => api<{ id: number; expires_in: number }>('POST', path(hostId), { mode, offer })
// Also tells Fleet that this page is still there.
export const followAssist = (hostId: number, id: number) => api<AssistFollow>('GET', path(hostId, id))
export const endAssist = (hostId: number, id: number) => api('POST', `${path(hostId, id)}/end`)
export const endAssistOnTheWayOut = (hostId: number, id: number) => tellOnTheWayOut(`${path(hostId, id)}/end`)
