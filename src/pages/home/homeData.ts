import { useQuery } from '@tanstack/react-query'
import { canEdit, isAdmin, useMe } from '../../api/auth'
import { api, withQuery } from '../../api/client'
import { useApnsDaysLeft, useAutomation, useConfig, useHostSummary, useNotifications, usePolicies, type Host } from '../../api/fleet'

const DAY = 24 * 60 * 60_000

export type Banner = { id: string; text: string; link?: { label: string; to: string; search?: Record<string, unknown> } }

// Things that stop features from working, worth a banner above everything else.
export function useBanners(): Banner[] {
  const { data: me } = useMe()
  const config = useConfig()
  const appleOn = !!(config.data?.mdm as { enabled_and_configured?: boolean } | undefined)?.enabled_and_configured
  // Fleet tells only admins about the certificate, and only they can renew it.
  const apns = useApnsDaysLeft(appleOn && isAdmin(me))
  const automation = useAutomation()
  const banners: Banner[] = []
  if (apns.data !== undefined) {
    const days = apns.data
    if (days <= 30)
      banners.push({
        id: 'apns',
        text: days < 0 ? 'The Apple push certificate has expired. Macs no longer get MDM commands.' : `The Apple push certificate expires in ${days} ${days === 1 ? 'day' : 'days'}. Renew it with the same Apple Account, or every Mac has to turn MDM on again.`,
        link: { label: 'Renew', to: '/settings/mdm' },
      })
  }
  if (automation.data && !automation.data.enabled)
    banners.push({ id: 'automation', text: 'Automatic script runs are off: failing policies only notify.', link: canEdit(me) ? { label: 'Turn on', to: '/alerts', search: { tab: 'runs' } } : undefined })
  return banners
}

export function useStats() {
  const summary = useHostSummary()
  const attention = useNotifications('attention')
  const policies = usePolicies()
  const open = attention.data?.notifications ?? []
  return {
    total: summary.data?.totals_hosts_count,
    online: summary.data?.online_count,
    attention: attention.data ? open.filter((n) => n.type !== 'app_requested').length : undefined,
    requests: attention.data ? open.filter((n) => n.type === 'app_requested').length : undefined,
    failingPolicies: policies.data?.filter((p) => p.failing_host_count > 0).length,
  }
}

// Devices last seen more than 7 days ago, longest gone first.
export const useNotSeen = () =>
  useQuery({
    queryKey: ['hosts', 'not_seen'],
    queryFn: async () => {
      const res = await api<{ hosts: Host[] | null }>('GET', withQuery('/hosts', { status: 'offline', order_key: 'seen_time', order_direction: 'asc', per_page: 50, device_mapping: true }))
      return (res.hosts ?? []).filter((h) => Date.now() - new Date(h.seen_time).getTime() > 7 * DAY)
    },
  })
