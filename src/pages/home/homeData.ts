import { canEdit, isAdmin, useMe } from '../../api/auth'
import { useApnsDaysLeft, useAutomation, useConfig, useNotifications, usePolicies } from '../../api/fleet'
import { useDeviceList } from '../../lists/devices'
import { matchesTime } from '../../utils/filters'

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

// The devices in use, which is what the Devices page opens with.
function useInUse() {
  const { all, loading, error } = useDeviceList()
  return { data: loading || error ? undefined : all.filter((d) => !d.onboarding), isPending: loading, error }
}

export function useStats() {
  const inUse = useInUse().data
  const attention = useNotifications('attention')
  const policies = usePolicies()
  const open = attention.data?.notifications ?? []
  return {
    total: inUse?.length,
    online: inUse?.filter((d) => d.status === 'online').length,
    attention: attention.data ? open.filter((n) => n.type !== 'app_requested').length : undefined,
    requests: attention.data ? open.filter((n) => n.type === 'app_requested').length : undefined,
    failingPolicies: policies.data?.filter((p) => p.failing_host_count > 0).length,
  }
}

// Devices last seen more than 7 days ago, longest gone first.
export function useNotSeen() {
  const { data, ...rest } = useInUse()
  const gone = data?.filter((d) => matchesTime(d.seen_time, 'over_7d')).sort((a, b) => Date.parse(a.seen_time) - Date.parse(b.seen_time))
  return { data: gone, ...rest }
}
