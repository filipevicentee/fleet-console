import { createRootRoute, redirect } from '@tanstack/react-router'
import { getToken } from '../api/client'
import Root from '../components/Root'
import NotFound from '../components/NotFound'

export const Route = createRootRoute({
  // Every page but the sign-in needs a token.
  beforeLoad: ({ location }) => {
    if (!getToken() && location.pathname !== '/login') {
      throw redirect({ to: '/login', search: { redirect: location.href } })
    }
  },
  component: Root,
  notFoundComponent: () => <NotFound title="Page not found" description="The address may be wrong, or the page has moved." />,
})
