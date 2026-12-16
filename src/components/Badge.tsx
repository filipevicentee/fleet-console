import type { ReactNode } from 'react'

export type BadgeColor = 'green' | 'blue' | 'red' | 'yellow' | 'gray'
export type BadgeMap = Record<string, { label: string; color: BadgeColor }>

const styles: Record<BadgeColor, string> = {
  green: 'bg-green-100 dark:bg-green-950 text-green-700 dark:text-green-300 border-green-200 dark:border-green-900',
  blue: 'bg-sky-100 dark:bg-sky-950 text-sky-700 dark:text-sky-300 border-sky-200 dark:border-sky-900',
  red: 'bg-destructive/10 text-destructive border-destructive/30',
  yellow: 'bg-yellow-100 dark:bg-yellow-950 text-yellow-700 dark:text-yellow-200 border-yellow-200 dark:border-yellow-900',
  gray: 'bg-hover text-text-3 border-border',
}

export default function Badge({ color = 'gray', children }: { color?: BadgeColor; children: ReactNode }) {
  return (
    // Fixed height, so it fits one-line cells that clip overflow
    <span className={`inline-flex h-5 items-center rounded-full border px-2 align-top text-[10px] leading-none font-medium tracking-wide uppercase ${styles[color]}`}>
      {children}
    </span>
  )
}

export function StatusBadge({ value, map }: { value: unknown; map?: BadgeMap }) {
  const raw = String(value)
  const def = map?.[raw.toLowerCase()]
  return <Badge color={def?.color}>{def?.label ?? raw}</Badge>
}
