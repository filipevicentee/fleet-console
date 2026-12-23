import type { MouseEvent } from 'react'
import type { MenuItem } from '../components/ActionMenu'

// Where a menu opens: the edges of its button, or a single point.
export type Edges = { top: number; bottom: number; left: number; right: number }

// A menu opened with a right click. `row`: the row it is about, `key`: new for every click.
export type MenuAt = Edges & { key: number; row: string | number; items: MenuItem[] }

let clicks = 0

// null = nothing to do here: the browser's own menu opens.
export function menuAt(e: MouseEvent, row: MenuAt['row'], items: MenuItem[]): MenuAt | null {
  if (!items.length) return null
  e.preventDefault()
  return { key: ++clicks, row, items, top: e.clientY, bottom: e.clientY, left: e.clientX, right: e.clientX }
}
