import { validateListSearch, type ListSearch } from '../../utils/listSearch'

// Tab of the Software page, kept in the address with the search and filters.
export type SoftwareSearch = ListSearch & { tab?: 'vulnerabilities' | 'os' }

export const validateSoftwareSearch = (s: Record<string, unknown>): SoftwareSearch => ({
  ...validateListSearch(s),
  tab: s.tab === 'vulnerabilities' || s.tab === 'os' ? s.tab : undefined,
})
