import { validateListSearch, type ListSearch } from '../../utils/listSearch'
import { RESULT_FILTERS, STARTED_BY_FILTERS, type ResultFilter, type StartedByFilter } from '../scriptRuns'
import { isNotificationType, SHOW_OPTIONS, type NotificationType, type Show } from './notificationTypes'

// Tab and filters of the Alerts page, kept in the address. Defaults are left out of it.
// show/type filter the notifications; by/result filter the automatic runs.
export type AlertsSearch = ListSearch & { tab?: 'runs'; show?: Show; type?: NotificationType; by?: StartedByFilter; result?: ResultFilter }

export function validateAlertsSearch(s: Record<string, unknown>): AlertsSearch {
  return {
    ...validateListSearch(s),
    tab: s.tab === 'runs' ? 'runs' : undefined,
    show: SHOW_OPTIONS.some((o) => o.value === s.show) && s.show !== 'attention' ? (s.show as Show) : undefined,
    type: isNotificationType(s.type) ? s.type : undefined,
    by: STARTED_BY_FILTERS.some((o) => o.value === s.by) ? (s.by as StartedByFilter) : undefined,
    result: RESULT_FILTERS.some((o) => o.value === s.result) ? (s.result as ResultFilter) : undefined,
  }
}
