import { validateListSearch, type ListSearch } from '../utils/listSearch'

// Tab of the Devices page, kept in the address with the search and filters (which are the same on both).
export type DevicesSearch = ListSearch & { tab?: 'onboarding' }

export const validateDevicesSearch = (s: Record<string, unknown>): DevicesSearch => ({
  ...validateListSearch(s),
  tab: s.tab === 'onboarding' ? 'onboarding' : undefined,
})
