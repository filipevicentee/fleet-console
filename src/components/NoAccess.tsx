import { Lock } from 'lucide-react'
import { canEdit, type Me } from '../api/auth'
import type { Access } from '../utils/access'
import NotFound from './NotFound'

// In place of a page that the signed-in person's role may not open.
export default function NoAccess({ access, me }: { access: Access; me: Me }) {
  return (
    <NotFound
      icon={<Lock className="size-5" strokeWidth={1.5} />}
      title="You do not have access to this page"
      description={`It is for ${access === 'admins' ? 'admins' : 'admins and maintainers'}, and you are ${canEdit(me) ? 'a maintainer' : 'an observer'}. Ask an admin if you need it.`}
    />
  )
}
