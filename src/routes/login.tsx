import { createFileRoute, redirect } from '@tanstack/react-router'
import { getToken, type SignedOutReason } from '../api/client'
import LoginPage from '../pages/LoginPage'
import { afterSignIn } from '../utils/afterSignIn'

export const Route = createFileRoute('/login')({
  validateSearch: (s: Record<string, unknown>): { redirect?: string; why?: SignedOutReason } => ({
    redirect: typeof s.redirect === 'string' ? s.redirect : undefined,
    why: s.why === 'api-only' || s.why === 'new-password' ? s.why : undefined,
  }),
  // Already signed in, for example in another tab.
  beforeLoad: ({ search }) => {
    if (getToken()) throw redirect({ to: afterSignIn(search.redirect), replace: true })
  },
  component: LoginPage,
})
