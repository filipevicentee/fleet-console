import type { ReactNode } from 'react'
import { CloudOff, SearchX } from 'lucide-react'
import BackCrumb, { type Crumb } from './BackCrumb'
import EmptyState from './EmptyState'

// A page with nothing to show, in the look of an empty list: the breadcrumb on top, the message in the middle.
// `failed`: Fleet could not be asked (not the same as "there is no such thing").
export default function NotFound({ crumb, title, description, failed = false, icon }: {
  crumb?: Crumb | Crumb[]
  title: string
  description?: string
  failed?: boolean
  icon?: ReactNode
}) {
  const Icon = failed ? CloudOff : SearchX
  return (
    <div className="flex h-full flex-col p-6">
      {crumb && <BackCrumb parent={crumb} title={failed ? 'Error' : 'Not found'} />}
      <div className="flex flex-1 items-center justify-center">
        <EmptyState icon={icon ?? <Icon className="size-5" strokeWidth={1.5} />} title={title} description={description} />
      </div>
    </div>
  )
}
