import { validateListSearch, type ListSearch } from '../../utils/listSearch'

// Tab and filter of the Software page, kept in the address. Defaults are left out of it.
export type SoftwareSearch = ListSearch & { tab?: 'vulnerabilities' | 'os'; vulnerable?: true }

export function validateSoftwareSearch(s: Record<string, unknown>): SoftwareSearch {
  return {
    ...validateListSearch(s),
    tab: s.tab === 'vulnerabilities' || s.tab === 'os' ? s.tab : undefined,
    vulnerable: s.vulnerable === true || s.vulnerable === 'true' ? true : undefined,
  }
}
