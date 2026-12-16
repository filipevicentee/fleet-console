export const PAGE_SIZES = [20, 50, 100] as const

// Page numbers to show: the first two, the last two and the current one with its neighbours;
// null marks a gap ("...").
export function pageWindow(page: number, totalPages: number): (number | null)[] {
  const keep = new Set([1, 2, totalPages - 1, totalPages, page - 1, page, page + 1])
  const out: (number | null)[] = []
  for (let p = 1; p <= totalPages; p++) {
    if (keep.has(p)) out.push(p)
    else if (out[out.length - 1] !== null) out.push(null)
  }
  return out
}
