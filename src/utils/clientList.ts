import { contains, matchesFilters, type Matchers } from './filters'
import type { ListSearch } from './listSearch'
import { PAGE_SIZES } from './pagination'

type Text<T> = (row: T) => (string | null | undefined)[]

export const searched = <T>(rows: T[], q: string | undefined, text: Text<T>) => (q ? rows.filter((row) => text(row).some((t) => contains(t, q))) : rows)

// Search, filter and page a list that came whole from Fleet. `matching` is every row the filters let
// through, whatever is searched for: what an export is about.
export function clientList<T>(all: T[], search: ListSearch, text: Text<T>, matchers: Matchers<T> = {}) {
  const { q, filters = {} } = search
  const matching = all.filter((row) => matchesFilters(row, filters, matchers))
  const found = searched(matching, q, text)
  const per = search.perPage ?? PAGE_SIZES[0]
  // The last page there is, when the rows of the one in the address are gone.
  const start = (Math.min(search.page ?? 1, Math.max(1, Math.ceil(found.length / per))) - 1) * per
  return { rows: found.slice(start, start + per), total: found.length, matching }
}
