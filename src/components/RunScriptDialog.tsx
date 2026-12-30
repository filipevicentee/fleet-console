import { useEffect, useRef, useState, type ReactNode } from 'react'
import { useNavigate } from '@tanstack/react-router'
import { ChevronRight } from 'lucide-react'
import { cancelRuns, runOneTimeScript, runScript, runScriptOnDevices, type StartedOn } from '../api/actions'
import { hasAnswered, isGone, scriptRunsOn, useAllHosts, useScriptResults, useScripts, type Host, type ScriptResult } from '../api/fleet'
import { queryClient } from '../api/queryClient'
import { resultOf, type RunResult } from '../pages/scriptRuns'
import { inputClass } from '../utils/fields'
import Badge from './Badge'
import { Button } from './Button'
import { CodeBlock } from './Detail'
import Dropdown from './Dropdown'
import Modal, { ModalActions, ModalDescription, ModalTitle } from './Modal'
import SegmentedControl from './SegmentedControl'

type Mode = 'saved' | 'once'
type System = 'windows' | 'macos'
type Draft = { mode: Mode } & Record<System, string> // PowerShell is of no use on a Mac: a text for each

// What was typed last stays until the page is reloaded or someone signs out, so that closing the window loses nothing.
const DRAFT = ['script_draft']
queryClient.setQueryDefaults(DRAFT, { gcTime: Infinity })

const MAX_LENGTH = 10_000 // Fleet's limit for a script that is not saved
const MAX_OUTPUT = 10_000 // the end of what a script wrote; Fleet drops the rest
const PLACEHOLDER = { windows: 'Get-Service Spooler | Restart-Service', macos: '#!/bin/sh\n\necho "Hello"' }
const devices = (n: number) => (n === 1 ? '1 device' : `${n} devices`)

// Runs a saved script, or one that is pasted and not kept, on the picked devices. The window stays open and shows what
// the script wrote, to change it and run it again. Only a saved script on several devices has a page of its own for that.
export default function RunScriptDialog({ hostIds, text: given, onClose }: { hostIds: number[]; text?: string; onClose: () => void }) {
  const navigate = useNavigate()
  const hosts = useAllHosts()
  const scripts = useScripts()
  const [draft, setDraft] = useState<Draft>(() => {
    const kept = queryClient.getQueryData<Draft>(DRAFT) ?? { mode: 'saved', windows: '', macos: '' }
    return given ? { ...kept, mode: 'once' } : kept
  })
  const [start, setStart] = useState(given) // until it is changed
  const [choice, setChoice] = useState<number | null>(null)
  const [system, setSystem] = useState<System>('windows')
  const [runs, setRuns] = useState<StartedOn[]>([])
  const [busy, setBusy] = useState<'run' | 'cancel' | ''>('')
  const [error, setError] = useState('')
  const results = useScriptResults(runs.flatMap((r) => r.execution_id ?? []))

  const { mode } = draft
  const change = (patch: Partial<Draft>) => {
    const next = { ...draft, ...patch }
    setDraft(next)
    queryClient.setQueryData(DRAFT, next)
  }

  // Another script: what the last one did is no longer about it. A run that still waits stays on the device's page.
  const pick = (same: boolean, set: () => void) => {
    if (same || busy === 'run') return
    set()
    setRuns([])
    setError('')
  }

  const picked = (hosts.data ?? []).filter((h) => hostIds.includes(h.id))
  const fitting = (name: string) => picked.filter((h) => scriptRunsOn(name, h.platform))
  const usable = (scripts.data ?? []).filter((s) => fitting(s.name).length)
  const script = usable.find((s) => s.id === choice)
  // A pasted script says nothing about where it runs: with both kinds of computer picked, that has to be chosen.
  const onSystem = { windows: fitting('.ps1'), macos: fitting('.sh') }
  const mixed = !!onSystem.windows.length && !!onSystem.macos.length
  const forSystem: System = mixed ? system : onSystem.windows.length ? 'windows' : 'macos'
  const targets = mode === 'once' ? onSystem[forSystem] : script ? fitting(script.name) : []
  const left = picked.length - targets.length
  const text = start ?? draft[forSystem]
  const length = [...text].length
  const tooLong = mode === 'once' && length > MAX_LENGTH
  const loadError = hosts.error ?? (mode === 'saved' ? scripts.error : null)

  // The runs' results come in the order of the runs that did start.
  const started = runs.filter((r) => r.execution_id)
  const rows: Row[] = runs.map((r) => {
    const host = hosts.data?.find((h) => h.id === r.host_id)
    const query = r.execution_id ? results[started.indexOf(r)] : undefined
    const answer = query?.data
    const gone = isGone(query?.error) && !hasAnswered(answer)
    return {
      ...r, host, answer,
      waiting: !r.error && !gone && !hasAnswered(answer),
      trouble: gone ? undefined : query?.error?.message,
      status: r.error ? { label: 'Not started', color: 'red' } : resultOf(answer ?? { exit_code: null, host_timeout: false }, gone),
    }
  })
  const waiting = rows.filter((r) => r.waiting)
  const ready = mode === 'once' ? !!text.trim() && !tooLong && targets.length > 0 : !!script

  const act = async (kind: 'run' | 'cancel', what: () => Promise<unknown>) => {
    setBusy(kind)
    setError('')
    try {
      await what()
    } catch (e) {
      // Nothing was started: what the run before it did is not the answer to this one.
      if (kind === 'run') setRuns([])
      setError(e instanceof Error ? e.message : 'It did not work.')
    }
    setBusy('')
  }
  const run = () =>
    act('run', async () => {
      const ids = targets.map((h) => h.id)
      if (mode === 'once') setRuns(await runOneTimeScript(ids, text))
      else if (script && ids.length === 1) setRuns([{ host_id: ids[0], execution_id: await runScript(ids[0], script.id) }])
      else if (script) {
        const batchId = await runScriptOnDevices(script.id, ids)
        onClose()
        await navigate({ to: '/script-batches/$batchId', params: { batchId } })
      }
    })
  const cancel = () => act('cancel', () => cancelRuns(waiting.map((r) => ({ host_id: r.host_id, execution_id: r.execution_id! }))))

  const where = targets.length === 1 ? targets[0].display_name : `${targets.length} devices, on each`
  const about = left && targets.length ? ` ${left === 1 ? '1 is' : `${left} are`} left out: this script is for ${mode === 'once' ? (forSystem === 'windows' ? 'Windows' : 'macOS') : /\.ps1$/i.test(script?.name ?? '') ? 'Windows' : 'macOS'}.` : ''

  return (
    <Modal open wide onClose={() => busy !== 'run' && onClose()}>
      {/* Not for a saved script: its list opens over the edge of this box, which would cut it off. */}
      <div className={`flex flex-col gap-4 ${mode === 'once' ? '-mx-1 max-h-[calc(100dvh-10rem)] overflow-y-auto px-1' : ''}`}>
        <ModalTitle>{hostIds.length === 1 ? `Run script${picked[0] ? ` on ${picked[0].display_name}` : ''}` : `Run script on ${hostIds.length} devices`}</ModalTitle>
        <SegmentedControl
          label="Which script"
          value={mode}
          onChange={(next) => pick(next === mode, () => change({ mode: next }))}
          options={[{ value: 'saved', label: 'Saved script' }, { value: 'once', label: 'One-time script' }]}
        />
        {mode === 'saved' ? (
          <>
            <Dropdown
              searchable
              placeholder="Pick a script"
              options={usable.map((s) => ({ value: s.id, label: s.name }))}
              value={script?.id ?? ''}
              onChange={(v) => pick(v === choice, () => setChoice(Number(v)))}
            />
            <ModalDescription>
              {script ? `Runs on ${where} when it is next online.${about}`
                : scripts.data && hosts.data && !usable.length ? `No saved script is for ${hostIds.length === 1 ? 'this device' : 'these devices'}.`
                : hostIds.length === 1 ? 'It runs when the device is next online.'
                : 'A script for Windows runs only on the Windows devices, one for macOS only on the Macs.'}
            </ModalDescription>
          </>
        ) : (
          <>
            {mixed && (
              <SegmentedControl
                label="Which devices"
                value={forSystem}
                onChange={(next) => pick(next === forSystem, () => setSystem(next))}
                options={[{ value: 'windows', label: `Windows (${onSystem.windows.length})` }, { value: 'macos', label: `macOS (${onSystem.macos.length})` }]}
              />
            )}
            {hosts.data ? (
              <textarea
                aria-label="Script"
                aria-invalid={tooLong}
                autoFocus
                spellCheck={false}
                autoCapitalize="off"
                autoCorrect="off"
                placeholder={PLACEHOLDER[forSystem]}
                className={`${inputClass} h-[32dvh] min-h-32 shrink-0 resize-none font-mono text-[13px] leading-relaxed whitespace-pre ${tooLong ? 'border-destructive' : ''}`}
                value={text}
                onChange={(e) => {
                  setStart(undefined)
                  change({ [forSystem]: e.target.value })
                }}
              />
            ) : <div className="h-[32dvh] min-h-32 shrink-0" />}
            <ModalDescription>
              {tooLong ? <span role="alert" className="text-destructive">{`This is ${length.toLocaleString()} characters long, and Fleet takes ${MAX_LENGTH.toLocaleString()} for a script that is not saved. Add it under Scripts instead.`}</span>
                : hosts.data && !targets.length ? 'Scripts cannot run on what you picked.'
                : `${forSystem === 'windows' ? 'PowerShell' : 'A shell script'}, run with full rights. It is not added to Scripts, but its text and output stay with the run: never put passwords in it.${about}`}
            </ModalDescription>
          </>
        )}
        {(error || loadError) && <p role="alert" className="text-sm text-destructive">{error || loadError?.message}</p>}
        {rows.length > 0 && <Results rows={rows} />}
      </div>
      <ModalActions>
        <Button variant="outlined" size="sm" onClick={onClose} disabled={busy === 'run'}>{rows.length ? 'Close' : 'Cancel'}</Button>
        {waiting.length > 0 ? (
          <Button variant="red-outlined" size="sm" isLoading={busy === 'cancel'} onClick={cancel}>Cancel run</Button>
        ) : (
          <Button size="sm" disabled={!ready} isLoading={busy === 'run'} onClick={run}>
            {`Run${rows.length ? ' again' : ''}${targets.length > 1 ? ` on ${devices(targets.length)}` : ''}`}
          </Button>
        )}
      </ModalActions>
    </Modal>
  )
}

type Row = StartedOn & { host?: Host; answer?: ScriptResult; waiting: boolean; trouble?: string; status: RunResult }

// How it went: with one device its output at once, with several a line for each that opens.
function Results({ rows }: { rows: Row[] }) {
  const [open, setOpen] = useState<number[]>([])
  // On a low screen the result is under the edge. Whoever is typing already is left alone.
  const section = useRef<HTMLElement>(null)
  const news = rows.length === 1 ? rows[0].status.label : ''
  useEffect(() => {
    if (document.activeElement?.tagName !== 'TEXTAREA') section.current?.scrollIntoView({ block: 'nearest' })
  }, [news])
  if (rows.length === 1) {
    const [r] = rows
    return (
      <section ref={section} aria-label="Result" className="flex flex-col gap-2 border-t border-border pt-4">
        <div role="status"><Badge color={r.status.color}>{r.status.label}</Badge></div>
        <Outcome row={r} />
      </section>
    )
  }
  const count = (label: string, n: number) => (n ? [`${n} ${label}`] : [])
  const answered = rows.filter((r) => hasAnswered(r.answer))
  const ran = answered.filter((r) => r.answer?.exit_code === 0).length
  return (
    <section ref={section} aria-label="Results" className="flex flex-col gap-2 border-t border-border pt-4">
      <p role="status" className="text-sm text-text-1">
        {[...count('ran', ran), ...count('failed', answered.length - ran), ...count('waiting', rows.filter((r) => r.waiting).length), ...count('canceled', rows.filter((r) => !r.waiting && !r.error && !hasAnswered(r.answer)).length), ...count('not started', rows.filter((r) => r.error).length)].join(', ')}
      </p>
      <ul className="max-h-[32dvh] min-h-24 divide-y divide-border overflow-y-auto rounded-lg border border-border">
        {rows.map((r) => {
          const shown = open.includes(r.host_id)
          return (
            <li key={r.host_id}>
              <button
                type="button"
                aria-expanded={shown}
                onClick={() => setOpen(shown ? open.filter((id) => id !== r.host_id) : [...open, r.host_id])}
                className="flex w-full cursor-pointer items-center gap-2 px-3 py-2 text-left text-sm text-text-1 transition hover:bg-hover"
              >
                <ChevronRight className={`size-4 shrink-0 text-text-3 transition ${shown ? 'rotate-90' : ''}`} strokeWidth={1.5} />
                <span className="min-w-0 flex-1 truncate">{r.host?.display_name ?? `Device ${r.host_id}`}</span>
                <Badge color={r.status.color}>{r.status.label}</Badge>
              </button>
              {shown && <div className="px-3 pb-3"><Outcome row={r} /></div>}
            </li>
          )
        })}
      </ul>
    </section>
  )
}

function Outcome({ row: { host, answer, error, waiting, trouble } }: { row: Row }): ReactNode {
  if (error) return <p className="text-sm text-destructive">{error}</p>
  if (waiting && trouble) return <p className="text-sm text-destructive">Could not ask Fleet for the result: {trouble} Trying again.</p>
  if (waiting) {
    return (
      <p className="text-sm text-text-3">
        {host && host.status !== 'online'
          ? 'The device is offline. The script runs when it is next online: you can close this window, the result shows on the device’s page.'
          : 'What the script writes shows here as soon as it is through.'}
      </p>
    )
  }
  if (!hasAnswered(answer)) return <p className="text-sm text-text-3">If the device already had the script, it still finishes, and Fleet ignores the result.</p>
  return (
    <>
      {answer?.message && answer.exit_code !== 0 && <p className="mb-2 text-sm text-text-3">{answer.message}</p>}
      <CodeBlock text={answer?.output} empty="The script wrote nothing." maxHeight="max-h-[24dvh]" />
      {[...(answer?.output ?? '')].length >= MAX_OUTPUT && <p className="mt-2 text-sm text-text-3">Fleet keeps only the last {MAX_OUTPUT.toLocaleString()} characters.</p>}
    </>
  )
}
