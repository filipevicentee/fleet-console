import { Outlet, useRouterState } from '@tanstack/react-router'
import { useMe } from '../api/auth'
import { allows, pageAccess } from '../utils/access'
import AppShell from './AppShell'
import { FeedbackHost } from './FeedbackHost'
import NoAccess from './NoAccess'
import NotFound from './NotFound'
import PageLoading from './PageLoading'

// The sign-in page stands alone; every other page sits in the app's shell.
export default function Root() {
  const path = useRouterState({ select: (s) => s.location.pathname })
  if (path === '/login') return <Outlet />
  return (
    <AppShell>
      <Page />
      <FeedbackHost />
    </AppShell>
  )
}

// A page that is not for the person's role is never drawn, however they got to its address, so it asks Fleet nothing either.
function Page() {
  const access = useRouterState({
    select: (s) => {
      const page = s.matches[s.matches.length - 1]
      return page ? pageAccess(page.fullPath, page.params) : 'everyone'
    },
  })
  const { data: me, error } = useMe()
  if (allows(access, me)) return <Outlet />
  if (me) return <NoAccess access={access} me={me} />
  return error ? <NotFound failed title="Could not load your account" description={error.message} /> : <PageLoading />
}
