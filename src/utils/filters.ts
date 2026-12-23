// The filters set on a list: per field, the values picked. A row has to match every field that has
// values, and of each field any one of them ("in Lisbon or Depots, and online").
export type Filters = Record<string, string[]>

export type FilterField = {
  id: string
  label: string
  options?: { value: string; label: string }[] // values to pick from
  text?: boolean // takes text the row has to contain, as many as wanted, next to any options
  single?: boolean // picking another value replaces the one before
  placeholder?: string // in a text field
}

export type Matchers<T> = Record<string, (row: T, value: string) => boolean>

export const matchesFilters = <T,>(row: T, filters: Filters, matchers: Matchers<T>) =>
  Object.entries(matchers).every(([id, match]) => !filters[id]?.length || filters[id].some((v) => match(row, v)))

export const contains = (text: string | null | undefined, part: string) => !!text?.toLowerCase().includes(part.trim().toLowerCase())

export const YES_NO = [{ value: 'yes', label: 'Yes' }, { value: 'no', label: 'No' }]

// Times, counted back from now.
export const LAST_OPTIONS = [
  { value: '1d', label: 'Last 24 hours' },
  { value: '7d', label: 'Last 7 days' },
  { value: '30d', label: 'Last 30 days' },
]
export const OVER_OPTIONS = [
  { value: 'over_7d', label: 'Over 7 days ago' },
  { value: 'over_30d', label: 'Over 30 days ago' },
]
export function matchesTime(at: string, value: string) {
  const [, over, days] = /^(over_)?(\d+)d$/.exec(value) ?? []
  const older = Date.now() - new Date(at).getTime() > Number(days) * 24 * 60 * 60_000
  return over ? older : !older
}
