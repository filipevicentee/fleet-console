import { validateListSearch, type ListSearch } from '../../utils/listSearch'
import { isNotificationType, SHOW_OPTIONS, type NotificationType, type Show } from './notificationTypes'

// Tab and filters of the Alerts page, kept in the address. Defaults are left out of it.
export type AlertsSearch = ListSearch & { tab?: 'runs'; show?: Show; type?: NotificationType }

export function validateAlertsSearch(s: Record<string, unknown>): AlertsSearch {
  return {
    ...validateListSearch(s),
    tab: s.tab === 'runs' ? 'runs' : undefined,
    show: SHOW_OPTIONS.some((o) => o.value === s.show) && s.show !== 'attention' ? (s.show as Show) : undefined,
    type: isNotificationType(s.type) ? s.type : undefined,
  }
}
