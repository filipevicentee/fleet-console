import type { Filters } from './filters'
import { PAGE_SIZES } from './pagination'

// Page, page size, search and filters of a list page, kept in the address. Defaults are left out of it.
export type ListSearch = { page?: number; perPage?: number; q?: string; filters?: Filters }

function validateFilters(f: unknown): Filters | undefined {
  if (!f || typeof f !== 'object' || Array.isArray(f)) return undefined
  const entries = Object.entries(f).map(([id, v]) => [id, (Array.isArray(v) ? v : [v]).map(String)] as const)
  return Object.fromEntries(entries.filter(([, v]) => v.length))
}

export function validateListSearch(s: Record<string, unknown>): ListSearch {
  const page = Math.floor(Number(s.page))
  const perPage = Number(s.perPage)
  return {
    page: page > 1 ? page : undefined,
    perPage: PAGE_SIZES.includes(perPage as (typeof PAGE_SIZES)[number]) && perPage !== PAGE_SIZES[0] ? perPage : undefined,
    q: typeof s.q === 'string' && s.q.trim() ? s.q.trim() : undefined,
    filters: validateFilters(s.filters),
  }
}
