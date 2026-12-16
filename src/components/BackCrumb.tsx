import { Link } from '@tanstack/react-router'
import { ChevronRight } from 'lucide-react'

export type ParentPath =
  | '/groups'
  | '/policies'
  | '/scripts'
  | '/app-catalog'
  | '/settings'
  | '/settings/users'
  | '/settings/enroll-secrets'
  | '/devices'

// "Parent › This page", above a page's title.
export default function BackCrumb({ parent, title }: { parent: { label: string; to: ParentPath }; title: string }) {
  return (
    <nav aria-label="Breadcrumb" className="flex items-center gap-1.5 text-sm text-text-3">
      <Link to={parent.to} className="rounded transition hover:text-text-1">
        {parent.label}
      </Link>
      <ChevronRight className="size-4" strokeWidth={1.5} />
      <span aria-current="page" className="text-text-1">{title}</span>
    </nav>
  )
}
