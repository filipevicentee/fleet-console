import { Link } from '@tanstack/react-router'
import { ChevronRight } from 'lucide-react'

export type ParentPath =
  | '/groups'
  | '/policies'
  | '/scripts'
  | '/reports'
  | '/app-catalog'
  | '/alerts'
  | '/settings'
  | '/settings/users'
  | '/settings/enroll-secrets'
  | '/settings/profiles'
  | '/devices'
  | '/devices/$id'
  | '/groups/$id'
  | '/policies/$id'
  | '/scripts/$id'
  | '/reports/$id'
  | '/app-catalog/$id'
  | '/settings/users/$id'
  | '/settings/profiles/$id'
  | '/software'

export type Crumb = { label: string; to: ParentPath; params?: { id: string }; search?: Record<string, unknown> }

// "Parent › This page", above a page's title. Several parents read left to right.
export default function BackCrumb({ parent, title }: { parent: Crumb | Crumb[]; title: string }) {
  const parents = Array.isArray(parent) ? parent : [parent]
  return (
    <nav aria-label="Breadcrumb" className="flex min-w-0 items-center gap-1.5 text-sm text-text-3">
      {parents.map((p) => (
        <span key={p.label + p.to} className="flex shrink-0 items-center gap-1.5">
          <Link to={p.to} params={p.params as never} search={p.search as never} className="rounded transition hover:text-text-1">
            {p.label}
          </Link>
          <ChevronRight className="size-4" strokeWidth={1.5} />
        </span>
      ))}
      <span aria-current="page" className="truncate text-text-1">{title}</span>
    </nav>
  )
}
