import type { ListSearch } from './listSearch'
import { PAGE_SIZES } from './pagination'

// Search and page a list that came whole from Fleet.
export function clientList<T>(all: T[], search: ListSearch, text: (row: T) => (string | null | undefined)[]) {
  const q = search.q?.toLowerCase()
  const found = q ? all.filter((row) => text(row).some((t) => t?.toLowerCase().includes(q))) : all
  const per = search.perPage ?? PAGE_SIZES[0]
  const start = ((search.page ?? 1) - 1) * per
  return { rows: found.slice(start, start + per), total: found.length }
}
