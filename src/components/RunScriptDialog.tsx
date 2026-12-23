import { useState } from 'react'
import { useNavigate } from '@tanstack/react-router'
import { runScript, runScriptOnDevices } from '../api/actions'
import { scriptRunsOn, useAllHosts, useScripts } from '../api/fleet'
import { Button } from './Button'
import Dropdown from './Dropdown'
import Modal, { ModalActions, ModalDescription, ModalTitle } from './Modal'
import { toast } from '../utils/feedback'

// Runs a saved script on the picked devices. A script is for one kind of computer: the others are left out.
export default function RunScriptDialog({ hostIds, onClose }: { hostIds: number[]; onClose: () => void }) {
  const navigate = useNavigate()
  const hosts = useAllHosts()
  const scripts = useScripts()
  const [choice, setChoice] = useState<number | null>(null)
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')

  const picked = (hosts.data ?? []).filter((h) => hostIds.includes(h.id))
  const fitting = (name: string) => picked.filter((h) => scriptRunsOn(name, h.platform))
  const usable = (scripts.data ?? []).filter((s) => fitting(s.name).length)
  const script = usable.find((s) => s.id === choice)
  const targets = script ? fitting(script.name) : []
  const left = picked.length - targets.length
  const loadError = hosts.error ?? scripts.error

  const run = async () => {
    if (!script) return
    setBusy(true)
    setError('')
    try {
      if (targets.length === 1) {
        await runScript(targets[0].id, script.id)
        toast(`Script queued: it runs when ${targets[0].display_name} is next online.`)
        onClose()
      } else {
        const batchId = await runScriptOnDevices(script.id, targets.map((h) => h.id))
        onClose()
        await navigate({ to: '/script-batches/$batchId', params: { batchId } })
      }
    } catch (e) {
      setError(e instanceof Error ? e.message : 'The script could not be started.')
      setBusy(false)
    }
  }

  return (
    <Modal open onClose={() => !busy && onClose()}>
      <div className="flex flex-col gap-4">
        <ModalTitle>{hostIds.length === 1 ? 'Run script' : `Run script on ${hostIds.length} devices`}</ModalTitle>
        <Dropdown searchable placeholder="Pick a script" options={usable.map((s) => ({ value: s.id, label: s.name }))} value={script?.id ?? ''} onChange={(v) => setChoice(Number(v))} />
        <ModalDescription>
          {script
            ? `Runs on ${targets.length === 1 ? targets[0].display_name : `${targets.length} devices, on each`} when it is next online.${left ? ` ${left === 1 ? '1 is' : `${left} are`} left out: this script is for ${/\.ps1$/i.test(script.name) ? 'Windows' : 'macOS'}.` : ''}`
            : scripts.data && hosts.data && !usable.length ? 'No saved script is for these devices.'
            : 'A script for Windows runs only on the Windows devices, one for macOS only on the Macs.'}
        </ModalDescription>
        {(error || loadError) && <p role="alert" className="text-sm text-destructive">{error || loadError?.message}</p>}
      </div>
      <ModalActions>
        <Button variant="outlined" size="sm" onClick={onClose} disabled={busy}>Cancel</Button>
        <Button size="sm" disabled={!script} isLoading={busy} onClick={run}>Run</Button>
      </ModalActions>
    </Modal>
  )
}
