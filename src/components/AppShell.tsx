import { useCallback, useState, type ReactNode } from 'react'
import TopBar from './TopBar'
import Drawer, { MobileDrawer } from './Drawer'
import { useStoredFlag } from '../utils/useStoredState'

export default function AppShell({ children }: { children: ReactNode }) {
  const [collapsed, setCollapsed] = useStoredFlag('fleet-console:drawer-collapsed', false)
  const [drawerOpen, setDrawerOpen] = useState(false)
  const closeDrawer = useCallback(() => setDrawerOpen(false), [])

  return (
    <div className="relative isolate flex h-svh flex-col bg-linear-to-b from-gradient to-bg to-25% text-text-1">
      <TopBar
        collapsed={collapsed}
        onToggleCollapsed={() => setCollapsed((c) => !c)}
        drawerOpen={drawerOpen}
        onToggleDrawer={() => setDrawerOpen((o) => !o)}
      />
      <MobileDrawer open={drawerOpen} onClose={closeDrawer} />

      <div className="flex min-h-0 flex-1">
        <Drawer collapsed={collapsed} />
        <main className="min-w-0 flex-1 overflow-auto border-border bg-bg sm:mr-2 sm:mb-2 sm:ml-2 sm:rounded-2xl sm:border lg:ml-0">
          {children}
        </main>
      </div>
    </div>
  )
}
