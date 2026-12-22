import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import { QueryClientProvider } from '@tanstack/react-query'
import { RouterProvider, createRouter } from '@tanstack/react-router'
import { routeTree } from './routeTree.gen'
import { handleUnauthorized } from './api/client'
import { queryClient } from './api/queryClient'
import './index.css'

const router = createRouter({ routeTree })

// A token Fleet no longer accepts (expired, signed out elsewhere) sends the user to sign in again.
handleUnauthorized(() => {
  queryClient.clear()
  // A page asks Fleet several things at once: the first refusal already went to the sign-in page.
  if (router.state.location.pathname === '/login') return
  const here = router.state.location.href
  router.navigate({ to: '/login', search: { redirect: here } })
})

declare module '@tanstack/react-router' {
  interface Register {
    router: typeof router
  }
}

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <QueryClientProvider client={queryClient}>
      <RouterProvider router={router} />
    </QueryClientProvider>
  </StrictMode>,
)
