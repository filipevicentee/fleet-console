import { useState, type FormEvent, type ReactNode } from 'react'
import { useQueryClient } from '@tanstack/react-query'
import { getRouteApi } from '@tanstack/react-router'
import { API_ONLY, keepSession, login, setRequiredPassword, signInWithToken, type Me, type Session } from '../api/auth'
import { ApiError } from '../api/client'
import { Button } from '../components/Button'
import { LogoMark, LogoWordmark } from '../components/Logo'
import { afterSignIn } from '../utils/afterSignIn'
import { inputClass } from '../utils/fields'

const route = getRouteApi('/login')

const textButton = 'cursor-pointer self-center rounded text-sm text-text-3 transition hover:text-text-1'

function LoginCard({ title, onSubmit, children }: { title: string; onSubmit: (e: FormEvent) => void; children: ReactNode }) {
  return (
    <div className="flex min-h-svh items-center justify-center bg-linear-to-b from-gradient to-bg p-4 text-text-1">
      <form onSubmit={onSubmit} className="flex w-full max-w-sm flex-col gap-4 rounded-2xl border border-border bg-bg p-6 shadow-sm">
        <div className="flex items-center gap-2">
          <LogoMark />
          <LogoWordmark />
          <span className="font-brand text-xl leading-none font-black tracking-tighter text-[#461203] dark:text-text-1">FLEET</span>
        </div>
        <h1 className="text-xl">{title}</h1>
        {children}
      </form>
    </div>
  )
}

// Fleet's own sign-in (email and password), or an API token for accounts that use SSO.
export default function LoginPage() {
  const { redirect, why } = route.useSearch()
  const navigate = route.useNavigate()
  const queryClient = useQueryClient()
  // Signed in, but Fleet wants a new password first.
  const [mustSetPassword, setMustSetPassword] = useState<Session | null>(null)
  const [notice, setNotice] = useState(why === 'api-only' ? API_ONLY : '')

  const enter = (me: Me) => {
    queryClient.clear()
    queryClient.setQueryData(['me'], me)
    navigate({ to: afterSignIn(redirect), replace: true })
  }
  const enterWith = (s: Session) => {
    keepSession(s)
    enter(s.user)
  }
  const signInAgain = (why = '') => {
    setNotice(why)
    setMustSetPassword(null)
  }

  if (mustSetPassword) return <SetPassword session={mustSetPassword} onDone={enterWith} onSignInAgain={signInAgain} />
  return <SignIn notice={notice} passwordChanged={why === 'new-password'} onSession={(s) => (s.user.force_password_reset ? setMustSetPassword(s) : enterWith(s))} onToken={enter} />
}

function SignIn({ notice, passwordChanged, onSession, onToken }: { notice: string; passwordChanged: boolean; onSession: (s: Session) => void; onToken: (me: Me) => void }) {
  const [mode, setMode] = useState<'password' | 'token'>('password')
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [token, setTokenText] = useState('')
  const [error, setError] = useState(notice)
  const [busy, setBusy] = useState(false)

  const submit = async (e: FormEvent) => {
    e.preventDefault()
    setError('')
    setBusy(true)
    try {
      if (mode === 'password') onSession(await login(email.trim(), password))
      else onToken(await signInWithToken(token.trim()))
    } catch (err) {
      setError(err instanceof ApiError && err.status === 401 ? (mode === 'password' ? 'Wrong email or password.' : 'Fleet does not accept this token.') : err instanceof Error ? err.message : 'Could not sign in.')
    } finally {
      setBusy(false)
    }
  }

  return (
    <LoginCard title="Sign in" onSubmit={submit}>
      {passwordChanged && !error && <p role="status" className="text-sm text-text-3">Your password is changed. Sign in with the new one.</p>}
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
      {error && <p role="alert" className="text-sm text-destructive">{error}</p>}
      <Button type="submit" fullWidth isLoading={busy}>
        Sign in
      </Button>
      <button type="button" onClick={() => { setMode(mode === 'password' ? 'token' : 'password'); setError('') }} className={textButton}>
        {mode === 'password' ? 'Use an API token instead' : 'Use email and password'}
      </button>
    </LoginCard>
  )
}

// A new account's first sign-in, or the first one after "Require password reset".
function SetPassword({ session, onDone, onSignInAgain }: { session: Session; onDone: (s: Session) => void; onSignInAgain: (why?: string) => void }) {
  const [password, setPassword] = useState('')
  const [repeat, setRepeat] = useState('')
  const [error, setError] = useState('')
  const [busy, setBusy] = useState(false)

  const submit = async (e: FormEvent) => {
    e.preventDefault()
    if (password !== repeat) return setError('The two passwords are not the same.')
    setError('')
    setBusy(true)
    try {
      onDone(await setRequiredPassword(session, password))
    } catch (err) {
      if (err instanceof ApiError && err.status === 401) return onSignInAgain('That took too long. Sign in again to set your password.')
      setError(err instanceof Error ? err.message : 'Could not set the password.')
      setBusy(false)
    }
  }

  return (
    <LoginCard title="Set a new password" onSubmit={submit}>
      <p className="text-sm text-text-3">Signed in as {session.user.email}. Pick your own password to continue.</p>
      {/* For the browser's password manager: whose password this is. */}
      <input type="email" autoComplete="username" value={session.user.email} readOnly hidden />
      <label className="flex flex-col gap-1.5 text-sm">
        New password
        <input type="password" autoComplete="new-password" required autoFocus className={inputClass} value={password} onChange={(e) => setPassword(e.target.value)} />
        <span className="text-xs text-text-3">12–48 characters, with at least 1 number and 1 symbol.</span>
      </label>
      <label className="flex flex-col gap-1.5 text-sm">
        Repeat it
        <input type="password" autoComplete="new-password" required className={inputClass} value={repeat} onChange={(e) => setRepeat(e.target.value)} />
      </label>
      {error && <p role="alert" className="text-sm text-destructive">{error}</p>}
      <Button type="submit" fullWidth isLoading={busy}>
        Set password
      </Button>
      <button type="button" onClick={() => onSignInAgain()} className={textButton}>
        Back to sign in
      </button>
    </LoginCard>
  )
}
