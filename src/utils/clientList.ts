import { contains, matchesFilters, type Matchers } from './filters'
import type { ListSearch } from './listSearch'
import { PAGE_SIZES } from './pagination'

// Search, filter and page a list that came whole from Fleet. `matching` is every row the filters let
// through, whatever is searched for: what an export holds.
export function clientList<T>(all: T[], search: ListSearch, text: (row: T) => (string | null | undefined)[], matchers: Matchers<T> = {}) {
  const { q, filters = {} } = search
  const matching = all.filter((row) => matchesFilters(row, filters, matchers))
  const found = q ? matching.filter((row) => text(row).some((t) => contains(t, q))) : matching
  const per = search.perPage ?? PAGE_SIZES[0]
  const start = ((search.page ?? 1) - 1) * per
  return { rows: found.slice(start, start + per), total: found.length, matching }
}
