// Reads a value from a row, following dots for nested fields ("group.name").
export function getValue(row: Record<string, unknown>, key: string): unknown {
  return key.split('.').reduce<unknown>((v, k) => (v && typeof v === 'object' ? (v as Record<string, unknown>)[k] : undefined), row)
}

const toDate = (value: unknown) => {
  const d = new Date(value as string)
  return Number.isNaN(d.getTime()) ? null : d
}

export function formatDate(value: unknown) {
  const d = toDate(value)
  return d ? d.toLocaleDateString(undefined, { day: '2-digit', month: 'short', year: 'numeric' }) : String(value)
}

export function formatDateTime(value: unknown) {
  const d = toDate(value)
  return d ? d.toLocaleString(undefined, { day: '2-digit', month: 'short', year: 'numeric', hour: '2-digit', minute: '2-digit' }) : String(value)
}

const units: [Intl.RelativeTimeFormatUnit, number][] = [
  ['year', 31536000],
  ['month', 2592000],
  ['week', 604800],
  ['day', 86400],
  ['hour', 3600],
  ['minute', 60],
]

// "5 minutes ago", "yesterday"; under a minute is "just now".
export function formatRelative(value: unknown) {
  const d = toDate(value)
  if (!d) return String(value)
  const seconds = (d.getTime() - Date.now()) / 1000
  const rtf = new Intl.RelativeTimeFormat(undefined, { numeric: 'auto' })
  for (const [unit, size] of units) {
    if (Math.abs(seconds) >= size) return rtf.format(Math.round(seconds / size), unit)
  }
  return 'just now'
}

export function formatBytes(value: unknown) {
  let n = Number(value)
  if (!Number.isFinite(n)) return String(value)
  const units = ['B', 'KB', 'MB', 'GB', 'TB']
  let i = 0
  while (n >= 1024 && i < units.length - 1) {
    n /= 1024
    i++
  }
  return `${n.toFixed(i === 0 || n >= 10 ? 0 : 1)} ${units[i]}`
}

// ISO timestamp -> value for <input type="datetime-local"> ("2026-10-22T14:30"), in the browser's timezone
export function isoToLocalInput(iso: string | null | undefined) {
  if (!iso) return ''
  const d = new Date(iso)
  const pad = (n: number) => String(n).padStart(2, '0')
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}T${pad(d.getHours())}:${pad(d.getMinutes())}`
}
