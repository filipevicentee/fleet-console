import { Link, useRouterState } from '@tanstack/react-router'
import { useMe } from '../api/auth'
import { canOpen } from '../utils/access'
import { navItems, type NavItem } from '../utils/navItems'

const isUnder = (path: string, { to, also }: NavItem) =>
  [to, also].some((p) => p && (path === p || (p !== '/' && path.startsWith(`${p}/`))))

export default function NavLinks({ collapsed = false, onNavigate }: { collapsed?: boolean; onNavigate?: () => void }) {
  const { data: me } = useMe()
  const path = useRouterState({ select: (s) => s.location.pathname })
  // Until Fleet has said who is signed in, a link that is not for everyone keeps its place but is not shown.
  return navItems.filter(({ to }) => !me || canOpen(to, me)).map((item) => {
    const { label, to, icon: Icon } = item
    const active = isUnder(path, item)
    return (
      <Link
        key={to}
        to={to}
        onClick={onNavigate}
        title={collapsed ? label : undefined}
        activeOptions={{ exact: to === '/' }}
        aria-current={active ? 'page' : undefined}
        className={`flex shrink-0 items-center gap-4 rounded-md p-2 text-sm transition ${active ? 'bg-active text-accent' : 'text-text-3 hover:bg-active/50'} ${canOpen(to, me) ? '' : 'invisible'}`}
      >
        <Icon className="size-5 shrink-0" strokeWidth={1.5} />
        <span className={`whitespace-nowrap transition-opacity ${collapsed ? 'opacity-0' : 'opacity-100'}`}>{label}</span>
      </Link>
    )
  })
}
