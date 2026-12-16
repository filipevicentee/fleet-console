import type { ReactNode } from 'react'

export default function EmptyState({ icon, title, description, bordered = false }: {
  icon: ReactNode
  title: string
  description?: string
  bordered?: boolean
}) {
  return (
    <div className={`flex flex-col items-center justify-center px-4 py-12 text-center ${bordered ? 'rounded-2xl border border-dashed border-border' : ''}`}>
      <div className="mb-2 flex size-10 items-center justify-center rounded-full border border-border bg-bg text-text-3">{icon}</div>
      <div className="text-text-1">{title}</div>
      {description && <div className="max-w-xs text-sm text-text-3">{description}</div>}
    </div>
  )
}
