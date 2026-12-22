import { Link } from '@tanstack/react-router'
import { useMe } from '../api/auth'
import { canOpen } from '../utils/access'
import { navItems } from '../utils/navItems'

export default function NavLinks({ collapsed = false, onNavigate }: { collapsed?: boolean; onNavigate?: () => void }) {
  const { data: me } = useMe()
  // Until Fleet has said who is signed in, a link that is not for everyone keeps its place but is not shown.
  return navItems.filter(({ to }) => !me || canOpen(to, me)).map(({ label, to, icon: Icon }) => (
    <Link
      key={to}
      to={to}
      onClick={onNavigate}
      title={collapsed ? label : undefined}
      activeOptions={{ exact: to === '/' }}
      className={`flex shrink-0 items-center gap-4 rounded-md p-2 text-sm transition ${canOpen(to, me) ? '' : 'invisible'}`}
      activeProps={{ className: 'bg-active text-accent', 'aria-current': 'page' }}
      inactiveProps={{ className: 'text-text-3 hover:bg-active/50' }}
    >
      <Icon className="size-5 shrink-0" strokeWidth={1.5} />
      <span className={`whitespace-nowrap transition-opacity ${collapsed ? 'opacity-0' : 'opacity-100'}`}>{label}</span>
    </Link>
  ))
}
