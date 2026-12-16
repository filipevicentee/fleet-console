import { createRootRoute, Outlet } from '@tanstack/react-router'
import AppShell from '../components/AppShell'
import PagePlaceholder from '../components/PagePlaceholder'

export const Route = createRootRoute({
  component: () => (
    <AppShell>
      <Outlet />
    </AppShell>
  ),
  notFoundComponent: () => <PagePlaceholder title="Page not found" />,
})
