import type { ColumnDef, Row } from '../components/DataList'
import { downloadCsv } from './csv'
import { formatBytes, formatDateTime, getValue } from './format'

// The text a cell would show, for CSV export (dates in full, not "2 hours ago").
function cellText<T extends Row>(col: ColumnDef<T>, row: T): unknown {
  if (col.exportValue) return col.exportValue(row)
  const value = getValue(row, col.key)
  if (value === null || value === undefined) return ''
  if (col.badge) return col.badge[String(value).toLowerCase()]?.label ?? value
  switch (col.format) {
    case 'date':
    case 'datetime':
    case 'relative':
      return formatDateTime(value)
    case 'bytes':
      return formatBytes(value)
    case 'boolean':
      return value ? 'Yes' : 'No'
    default:
      return Array.isArray(value) ? value.join(', ') : value
  }
}

export function exportColumns<T extends Row>(filename: string, columns: ColumnDef<T>[], rows: T[]) {
  downloadCsv(
    filename,
    columns.map((c) => c.label),
    rows.map((r) => columns.map((c) => cellText(c, r))),
  )
}
