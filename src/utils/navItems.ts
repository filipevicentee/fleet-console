import {
  BellRing,
  CloudDownload,
  LayoutDashboard,
  MonitorSmartphone,
  Network,
  ScrollText,
  Settings,
  Package,
  SquareTerminal,
  type LucideIcon,
} from 'lucide-react'

export type NavItem = {
  label: string
  icon: LucideIcon
  to: '/' | '/alerts' | '/devices' | '/groups' | '/policies' | '/scripts' | '/app-catalog' | '/software' | '/settings'
}

export const navItems: NavItem[] = [
  { label: 'Home', icon: LayoutDashboard, to: '/' },
  { label: 'Alerts', icon: BellRing, to: '/alerts' },
  { label: 'Devices', icon: MonitorSmartphone, to: '/devices' },
  { label: 'Groups', icon: Network, to: '/groups' },
  { label: 'Policies', icon: ScrollText, to: '/policies' },
  { label: 'Scripts', icon: SquareTerminal, to: '/scripts' },
  { label: 'App Catalog', icon: CloudDownload, to: '/app-catalog' },
  { label: 'Software', icon: Package, to: '/software' },
  { label: 'Settings', icon: Settings, to: '/settings' },
]
