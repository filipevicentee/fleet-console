import { useQueryClient } from '@tanstack/react-query'
import { useNavigate } from '@tanstack/react-router'
import { CircleUserRound, KeyRound, LogOut } from 'lucide-react'
import { logout, useMe } from '../api/auth'
import { getToken } from '../api/client'
import { toast } from '../utils/feedback'
import ActionMenu from './ActionMenu'

const initials = (name: string) =>
  name.split(/\s+/).filter(Boolean).slice(0, 2).map((w) => w[0]?.toUpperCase()).join('') || '?'

// The avatar in the top bar: who is signed in, their account, their API key, and Sign out.
export default function UserMenu() {
  const { data: me } = useMe()
  const navigate = useNavigate()
  const queryClient = useQueryClient()

  const signOut = async () => {
    await logout()
    queryClient.clear()
    navigate({ to: '/login' })
  }

  // The key of this sign-in, as in Fleet's own "Get API token": signing out ends it.
  const copyKey = () => {
    const key = getToken()
    if (key) navigator.clipboard.writeText(key).then(() => toast('API key copied. It stops working when you sign out.'), () => toast('The browser did not allow copying.', true))
  }

  return (
    <ActionMenu
      label={me ? `Signed in as ${me.name}` : 'Account'}
      heading={
        me && (
          <>
            <span className="block text-sm text-text-1">{me.name}</span>
            <span className="block wrap-anywhere">{me.email}</span>
          </>
        )
      }
      items={[
        { label: 'My account', icon: CircleUserRound, onSelect: () => navigate({ to: '/account' }) },
        { label: 'Copy API key', icon: KeyRound, onSelect: copyKey },
        { label: 'Sign out', icon: LogOut, onSelect: signOut },
      ]}
      className="flex size-7 shrink-0 cursor-pointer items-center justify-center rounded-full bg-accent text-[11px] text-white transition hover:bg-accent-hover"
    >
      {me ? initials(me.name) : ''}
    </ActionMenu>
  )
}
