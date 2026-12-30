import type { ReactNode } from 'react'
import { Link } from '@tanstack/react-router'
import { ChevronRight } from 'lucide-react'

// A dashboard section: title, an optional "View all" link or other controls, then the content.
export default function Card({ title, link, controls, className = '', children }: {
  title: string
  link?: { label: string; to: string; search?: Record<string, unknown> }
  controls?: ReactNode
  className?: string
  children: ReactNode
}) {
  return (
    <section className={`flex min-w-0 flex-col gap-4 rounded-2xl border border-border bg-bg p-5 ${className}`}>
      <div className="flex min-h-8 flex-wrap items-center justify-between gap-3">
        <h2 className="text-base text-text-1">{title}</h2>
        {controls}
        {link && (
          <Link to={link.to} search={link.search} className="flex items-center gap-1 rounded text-sm text-text-3 transition hover:text-text-1">
            {link.label}
            <ChevronRight className="size-4" strokeWidth={1.5} />
          </Link>
        )}
      </div>
      {children}
    </section>
  )
}
