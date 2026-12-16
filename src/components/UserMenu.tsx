import { useQueryClient } from '@tanstack/react-query'
import { useNavigate } from '@tanstack/react-router'
import { LogOut } from 'lucide-react'
import { logout, useMe } from '../api/auth'
import ActionMenu from './ActionMenu'

const initials = (name: string) =>
  name.split(/\s+/).filter(Boolean).slice(0, 2).map((w) => w[0]?.toUpperCase()).join('') || '?'

// The avatar in the top bar: who is signed in, and Sign out.
export default function UserMenu() {
  const { data: me } = useMe()
  const navigate = useNavigate()
  const queryClient = useQueryClient()

  const signOut = async () => {
    await logout()
    queryClient.clear()
    navigate({ to: '/login' })
  }

  return (
    <ActionMenu
      label={me ? `Signed in as ${me.name}` : 'Account'}
      heading={me ? `${me.name} · ${me.email}` : undefined}
      items={[{ label: 'Sign out', icon: LogOut, onSelect: signOut }]}
      className="flex size-7 shrink-0 cursor-pointer items-center justify-center rounded-full bg-accent text-[11px] text-white transition hover:bg-accent-hover"
    >
      {me ? initials(me.name) : ''}
    </ActionMenu>
  )
}
