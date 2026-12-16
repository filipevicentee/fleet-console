import type { ReactNode } from 'react'
import BackCrumb, { type Crumb } from './BackCrumb'
import Card from './Card'

// The top of a detail page: breadcrumb, title with its badges, a line under it, and the actions.
export function DetailHeader({ crumb, title, badges, subtitle, actions }: {
  crumb: Crumb | Crumb[]
  title: string
  badges?: ReactNode
  subtitle?: ReactNode
  actions?: ReactNode
}) {
  return (
    <>
      <BackCrumb parent={crumb} title={title} />
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div className="flex min-w-0 flex-col gap-1.5">
          <div className="flex flex-wrap items-center gap-2">
            <h1 className="truncate text-xl text-text-1">{title}</h1>
            {badges}
          </div>
          {subtitle && <div className="text-sm text-text-3">{subtitle}</div>}
        </div>
        {actions && <div className="flex flex-wrap gap-2">{actions}</div>}
      </div>
    </>
  )
}

// Loading, or why the item could not be shown, under the same breadcrumb.
export function DetailState({ crumb, query, noun }: { crumb: Crumb | Crumb[]; query: { isPending: boolean; error: Error | null }; noun: string }) {
  if (query.isPending) return <div className="p-6 text-sm text-text-3">Loading…</div>
  const notFound = !!query.error && 'status' in query.error && query.error.status === 404
  return (
    <div className="flex flex-col gap-2.5 p-6">
      <BackCrumb parent={crumb} title="Not found" />
      <h1 className="text-xl text-text-1">{notFound || !query.error ? `No such ${noun}` : `Could not load this ${noun}`}</h1>
      {query.error && !notFound && <p className="text-sm text-text-3">{query.error.message}</p>}
    </div>
  )
}

export type Fact = [label: string, value: ReactNode, opts?: { wide?: boolean; tone?: 'red' }]

// Label/value pairs in a grid, as in the device page's About card.
export function Facts({ title = 'About', items, columns = 3 }: { title?: string; items: Fact[]; columns?: 2 | 3 }) {
  return (
    <Card title={title}>
      <dl className={`grid grid-cols-1 gap-x-6 gap-y-3 sm:grid-cols-2 ${columns === 3 ? 'xl:grid-cols-3' : ''}`}>
        {items.map(([label, value, opts]) => (
          <div key={label} className={`flex min-w-0 flex-col gap-0.5 ${opts?.wide ? 'sm:col-span-full' : ''}`}>
            <dt className="text-xs text-text-3">{label}</dt>
            <dd className={`min-w-0 text-sm ${opts?.wide ? 'break-words whitespace-pre-wrap' : 'truncate'} ${opts?.tone === 'red' ? 'text-destructive' : 'text-text-1'}`}>
              {value === '' || value === null || value === undefined ? <span className="text-text-3">-</span> : value}
            </dd>
          </div>
        ))}
      </dl>
    </Card>
  )
}

// Script text, a query or a script's output: monospace, kept as it is, scrolls when long.
export function CodeBlock({ text, empty = 'Nothing.', maxHeight = 'max-h-[28rem]' }: { text?: string | null; empty?: string; maxHeight?: string }) {
  if (!text) return <span className="text-sm text-text-3">{empty}</span>
  return (
    <pre className={`${maxHeight} overflow-auto rounded-lg border border-border bg-hover p-3 font-mono text-[13px] leading-relaxed whitespace-pre text-text-1`}>
      {text}
    </pre>
  )
}
