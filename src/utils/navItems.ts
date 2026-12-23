import {
  BellRing,
  CloudDownload,
  FileChartColumn,
  History,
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
  to: '/' | '/alerts' | '/devices' | '/groups' | '/policies' | '/scripts' | '/reports' | '/app-catalog' | '/software' | '/logs' | '/settings'
}

export const navItems: NavItem[] = [
  { label: 'Home', icon: LayoutDashboard, to: '/' },
  { label: 'Alerts', icon: BellRing, to: '/alerts' },
  { label: 'Devices', icon: MonitorSmartphone, to: '/devices' },
  { label: 'Groups', icon: Network, to: '/groups' },
  { label: 'Policies', icon: ScrollText, to: '/policies' },
  { label: 'Scripts', icon: SquareTerminal, to: '/scripts' },
  { label: 'Reports', icon: FileChartColumn, to: '/reports' },
  { label: 'App Catalog', icon: CloudDownload, to: '/app-catalog' },
  { label: 'Software', icon: Package, to: '/software' },
  { label: 'Logs', icon: History, to: '/logs' },
  { label: 'Settings', icon: Settings, to: '/settings' },
]
