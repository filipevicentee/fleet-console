import { useEffect, useState } from 'react'
import { changeAccountName } from '../api/actions'
import { hasAnswered, isGone, useHost, useHostUsedBy, useScriptResults } from '../api/fleet'
import { refresh } from '../api/queryClient'
import { resultOf } from '../pages/scriptRuns'
import { isAdminGroup, localAccounts } from '../utils/accounts'
import { inputClass } from '../utils/fields'
import { nameFromEmail, usernameFromEmail, usernameProblem } from '../utils/onboarding'
import Badge from './Badge'
import { Button } from './Button'
import Dropdown from './Dropdown'
import Modal, { ModalActions, ModalDescription, ModalTitle } from './Modal'

// The username and full name of one of the device's accounts, as in Windows' own netplwiz. Both are suggested from the
// "Used by" email and changed only on a click. The window stays open until the device has said how it went.
export default function ChangeNameDialog({ hostId, onClose }: { hostId: number; onClose: () => void }) {
  const host = useHost(hostId)
  const usedBy = useHostUsedBy(hostId)
  const accounts = host.data ? localAccounts(host.data) : []
  const standard = accounts.filter((a) => !isAdminGroup(a.groupname))
  const [picked, setPicked] = useState('')
  const [typedUsername, setTypedUsername] = useState<string | null>(null)
  const [typedName, setTypedName] = useState<string | null>(null)
  const [sent, setSent] = useState('')
  const [run, setRun] = useState('')
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')
  const query = useScriptResults(run ? [run] : [])[0]

  // The person's account, when there is only one it can be.
  const likely = standard.length === 1 ? standard[0] : accounts.length === 1 ? accounts[0] : undefined
  // Once it was renamed, the account goes by the name that was sent.
  const chosen = [picked, sent].map((name) => accounts.find((a) => name && a.username === name)).find(Boolean) ?? likely
  const account = chosen?.username ?? ''
  // An administrator next to other accounts is IT's own: nobody's email is suggested for it.
  const theirs = !!chosen && (chosen === likely || !isAdminGroup(chosen.groupname))
  const username = typedUsername ?? ((theirs && usernameFromEmail(usedBy.data)) || account)
  const name = typedName ?? (theirs ? nameFromEmail(usedBy.data) : '')
  const usernameWrong = username.trim() === account ? '' : usernameProblem(username.trim())

  const answer = query?.data
  const gone = isGone(query?.error) && !hasAnswered(answer)
  const waiting = !!run && !gone && !hasAnswered(answer)
  const result = run ? resultOf(answer ?? { exit_code: null, host_timeout: false }, gone) : null
  const done = answer?.exit_code === 0
  const said = hasAnswered(answer) ? answer?.output.trim().split('\n').pop()?.replace(/^ERROR: /, '') : ''

  // The page behind goes by the new username at once.
  useEffect(() => {
    if (done) void refresh(['host', hostId])
  }, [done, hostId])

  const change = (set: () => void) => {
    set()
    setRun('') // what the last run did is not about this one
    setError('')
  }
  const save = async () => {
    setBusy(true)
    setError('')
    try {
      setRun(await changeAccountName(hostId, { username: account, new_username: username.trim(), name: name.trim() }))
      setSent(username.trim())
    } catch (e) {
      setError(e instanceof Error ? e.message : 'The name could not be changed.')
    }
    setBusy(false)
  }

  const ready = !!account && !!username.trim() && !usernameWrong && !!name.trim() && !waiting
  const problem = error || host.error?.message
  return (
    <Modal open onClose={() => !busy && onClose()}>
      <form id="change-name" className="flex flex-col gap-4" onSubmit={(e) => { e.preventDefault(); if (ready && !done) void save() }}>
        <ModalTitle>Change name{host.data ? ` on ${host.data.display_name}` : ''}</ModalTitle>
        <div className="flex flex-col gap-1.5">
          <span className="text-sm text-text-1">Account</span>
          <Dropdown options={accounts.map((a) => ({ value: a.username, label: a.username }))} value={account} onChange={(v) => change(() => setPicked(String(v)))} placeholder="Pick an account" />
        </div>
        <label className="flex flex-col gap-1.5 text-sm text-text-1">
          Username
          <input className={inputClass} value={username} placeholder="name.surname" autoCapitalize="none" autoComplete="off" spellCheck={false} aria-invalid={!!usernameWrong} onChange={(e) => change(() => setTypedUsername(e.target.value))} />
          {usernameWrong && <span role="alert" className="text-xs text-destructive">{usernameWrong}</span>}
        </label>
        <label className="flex flex-col gap-1.5 text-sm text-text-1">
          Full name
          <input className={inputClass} maxLength={64} value={name} placeholder="Name Surname" autoComplete="off" onChange={(e) => change(() => setTypedName(e.target.value))} />
        </label>
        {!host.isPending && !host.error && !accounts.length && <ModalDescription>The device has not reported any account yet. Refetch it first.</ModalDescription>}
        {result && (
          <div aria-live="polite" className="flex flex-col items-start gap-2">
            <Badge color={result.color}>{done ? 'Changed' : result.label}</Badge>
            <p className="text-sm text-text-3">
              {waiting ? (host.data?.status === 'online' ? 'This takes up to a minute. You can close this window.' : 'The device is offline: it changes the name when it is back. You can close this window.') : (query?.error && !gone ? query.error.message : said)}
            </p>
          </div>
        )}
        {problem && <p role="alert" className="text-sm text-destructive">{problem}</p>}
      </form>
      <ModalActions>
        <Button variant="outlined" size="sm" onClick={onClose} disabled={busy}>{run ? 'Close' : 'Cancel'}</Button>
        {!done && <Button type="submit" form="change-name" size="sm" disabled={!ready} isLoading={busy}>{run && !waiting ? 'Try again' : 'Change name'}</Button>}
      </ModalActions>
    </Modal>
  )
}
