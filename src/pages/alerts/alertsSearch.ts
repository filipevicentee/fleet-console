import { validateListSearch, type ListSearch } from '../../utils/listSearch'

// Tab of the Alerts page, kept in the address with the search and filters.
export type AlertsSearch = ListSearch & { tab?: 'runs' }

export const validateAlertsSearch = (s: Record<string, unknown>): AlertsSearch => ({
  ...validateListSearch(s),
  tab: s.tab === 'runs' ? 'runs' : undefined,
})
