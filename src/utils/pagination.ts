export const PAGE_SIZES = [20, 50, 100] as const

const SLOTS = 7

// Page numbers to show, always SLOTS entries once there are more pages than that: the first and
// last page, and a run of pages around the current one that slides as you move. null marks a gap ("...").
// 8 pages: page 1 → 1 2 3 4 5 … 8, page 5 → 1 … 4 5 6 7 8.
export function pageWindow(page: number, totalPages: number): (number | null)[] {
  const range = (from: number, to: number) => Array.from({ length: to - from + 1 }, (_, i) => from + i)
  if (totalPages <= SLOTS) return range(1, totalPages)
  const inner = SLOTS - 4 // pages between "1 …" and "… last"
  if (page <= inner + 1) return [...range(1, SLOTS - 2), null, totalPages]
  if (page >= totalPages - inner) return [1, null, ...range(totalPages - (SLOTS - 3), totalPages)]
  const half = Math.floor(inner / 2)
  return [1, null, ...range(page - half, page + half), null, totalPages]
}
