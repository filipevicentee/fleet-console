import type { ReactNode } from 'react'
import BackCrumb, { type ParentPath } from './BackCrumb'

// Header of a page under another one: a way back to it, the title and an optional line about the page.
export default function NewItemPage({ parent, title, description, actions, children }: {
  parent: { label: string; to: ParentPath }
  title: string
  description?: ReactNode
  actions?: ReactNode // buttons on the title's line
  children: ReactNode
}) {
  return (
    <div className="flex flex-col gap-2.5 p-6">
      <BackCrumb parent={parent} title={title} />
      <div className="flex flex-wrap items-center justify-between gap-2">
        <h1 className="text-xl text-text-1">{title}</h1>
        {actions}
      </div>
      {description && <p className="max-w-3xl text-sm text-text-3">{description}</p>}
      {children}
    </div>
  )
}
