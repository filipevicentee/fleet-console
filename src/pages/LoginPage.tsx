import { useState, type FormEvent } from 'react'
import { useQueryClient } from '@tanstack/react-query'
import { getRouteApi } from '@tanstack/react-router'
import { login, signInWithToken } from '../api/auth'
import { ApiError } from '../api/client'
import { Button } from '../components/Button'
import { LogoMark, LogoWordmark } from '../components/Logo'
import { inputClass } from '../utils/fields'

const route = getRouteApi('/login')

// Fleet's own sign-in (email and password), or an API token for accounts that use SSO.
export default function LoginPage() {
  const { redirect } = route.useSearch()
  const navigate = route.useNavigate()
  const queryClient = useQueryClient()
  const [mode, setMode] = useState<'password' | 'token'>('password')
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [token, setTokenText] = useState('')
  const [error, setError] = useState('')
  const [busy, setBusy] = useState(false)

  const submit = async (e: FormEvent) => {
    e.preventDefault()
    setError('')
    setBusy(true)
    try {
      const me = mode === 'password' ? await login(email.trim(), password) : await signInWithToken(token.trim())
      queryClient.clear()
      queryClient.setQueryData(['me'], me)
      navigate({ to: redirect && redirect.startsWith('/') && !redirect.startsWith('//') ? redirect : '/', replace: true })
    } catch (err) {
      setError(err instanceof ApiError && err.status === 401 ? (mode === 'password' ? 'Wrong email or password.' : 'Fleet does not accept this token.') : err instanceof Error ? err.message : 'Could not sign in.')
    } finally {
      setBusy(false)
    }
  }

  return (
    <div className="flex min-h-svh items-center justify-center bg-linear-to-b from-gradient to-bg p-4 text-text-1">
      <form onSubmit={submit} className="flex w-full max-w-sm flex-col gap-4 rounded-2xl border border-border bg-bg p-6 shadow-sm">
        <div className="flex items-center gap-2">
          <LogoMark />
          <LogoWordmark />
          <span className="font-brand text-xl leading-none font-black tracking-tighter text-[#461203] dark:text-text-1">FLEET</span>
        </div>
        <h1 className="text-xl">Sign in</h1>
        {mode === 'password' ? (
          <>
            <label className="flex flex-col gap-1.5 text-sm">
              Email
              <input type="email" autoComplete="username" required autoFocus className={inputClass} value={email} onChange={(e) => setEmail(e.target.value)} />
            </label>
            <label className="flex flex-col gap-1.5 text-sm">
              Password
              <input type="password" autoComplete="current-password" required className={inputClass} value={password} onChange={(e) => setPassword(e.target.value)} />
            </label>
          </>
        ) : (
          <label className="flex flex-col gap-1.5 text-sm">
            API token
            <input type="password" autoComplete="off" required autoFocus className={inputClass} value={token} onChange={(e) => setTokenText(e.target.value)} />
          </label>
        )}
        {error && <p className="text-sm text-destructive">{error}</p>}
        <Button type="submit" fullWidth isLoading={busy}>
          Sign in
        </Button>
        <button type="button" onClick={() => { setMode(mode === 'password' ? 'token' : 'password'); setError('') }} className="cursor-pointer self-center rounded text-sm text-text-3 transition hover:text-text-1">
          {mode === 'password' ? 'Use an API token instead' : 'Use email and password'}
        </button>
      </form>
    </div>
  )
}
