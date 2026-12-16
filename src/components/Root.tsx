import { Outlet, useRouterState } from '@tanstack/react-router'
import AppShell from './AppShell'
import { FeedbackHost } from './FeedbackHost'

// The sign-in page stands alone; every other page sits in the app's shell.
export default function Root() {
  const path = useRouterState({ select: (s) => s.location.pathname })
  if (path === '/login') return <Outlet />
  return (
    <AppShell>
      <Outlet />
      <FeedbackHost />
    </AppShell>
  )
}

