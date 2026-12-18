import { useState } from 'react'
import { Trash2, Upload } from 'lucide-react'
import { removeAgentInstaller, setAgentProtection, uploadAgentInstaller } from '../../api/actions'
import { isAdmin, useMe } from '../../api/auth'
import { useAgentProtection } from '../../api/fleet'
import { Button } from '../../components/Button'
import Card from '../../components/Card'
import { Facts } from '../../components/Detail'
import FileInput from '../../components/FileInput'
import PageLoading from '../../components/PageLoading'
import Toggle from '../../components/Toggle'
import { confirmAction, runAction } from '../../utils/feedback'
import { formatBytes, formatDateTime } from '../../utils/format'

// Our fork, Windows only: a device that still checks in over MDM while its agent is silent gets
// the agent installer again, over MDM. A built-in profile takes "Disconnect" away in Settings.
export default function AgentProtectionSettings() {
  const { data: me } = useMe()
  const q = useAgentProtection()
  const [file, setFile] = useState<File | null>(null)
  const [busy, setBusy] = useState(false)

  if (q.isPending) return <PageLoading />
  if (q.error || !q.data) {
    return <div className="rounded-2xl border border-border p-6 text-sm text-destructive">Could not load from Fleet: {q.error?.message ?? 'no answer'}</div>
  }
  const p = q.data
  const admin = isAdmin(me)
  const inst = p.installer

  const ask = (on: boolean) =>
    confirmAction({
      title: on ? 'Turn on agent protection?' : 'Turn off agent protection?',
      description: on
        ? 'Every Windows device gets a profile that takes "Disconnect" away under Settings > Accounts > Access work or school. A device whose agent goes silent while MDM still checks in is sent the agent installer again, and you get an alert. Before IT removes an agent on purpose, pause protection on that device\'s page.'
        : 'The profile is removed from every Windows device, removed agents are no longer put back, and open agent alerts are closed.',
      confirmLabel: on ? 'Turn on' : 'Turn off',
      run: () => setAgentProtection(on),
      done: on ? 'Agent protection is on.' : 'Agent protection is off.',
    })

  const upload = async () => {
    if (!file) return
    setBusy(true)
    await runAction(async () => {
      await uploadAgentInstaller(file)
      setFile(null)
    }, 'The installer is kept on the server.')
    setBusy(false)
  }

  return (
    <>
      <Card title="Agent protection (Windows)" controls={<Toggle checked={p.enabled} disabled={!admin} onChange={ask} label={p.enabled ? 'On' : 'Off'} />}>
        <div className="flex flex-col gap-2 text-sm text-text-2">
          <p>Someone with administrator rights who removes both the agent and MDM is not stopped: then only the alerts tell you.</p>
          {!p.windows_mdm && <p className="text-destructive">Windows MDM is off on this server (Settings &gt; MDM): nothing can be sent to devices.</p>}
          {p.enabled && !inst && <p className="text-destructive">No agent installer is kept on the server: you get the alert, but nothing is put back.</p>}
          {!admin && <p className="text-text-3">Only an admin can change this.</p>}
        </div>
      </Card>

      {p.enabled && (
        <Facts
          title="Right now"
          items={[
            ['Agent silent, being watched', String(p.watching)],
            ['Installer sent', String(p.reinstalling)],
            ['Paused by IT', String(p.paused)],
          ]}
        />
      )}

      <Card
        title="Agent installer"
        controls={
          admin && inst ? (
            <Button
              variant="outlined"
              size="sm"
              icon={<Trash2 />}
              onClick={() =>
                confirmAction({
                  title: 'Remove the agent installer?',
                  description: 'Fleet then has nothing to put back on a device whose agent was removed.',
                  confirmLabel: 'Remove',
                  run: removeAgentInstaller,
                  done: 'The installer was removed.',
                })
              }
            >
              Remove
            </Button>
          ) : undefined
        }
      >
        <div className="flex flex-col gap-3 text-sm text-text-2">
          {inst ? (
            <dl className="grid grid-cols-[auto_1fr] gap-x-6 gap-y-1.5">
              <dt className="text-text-3">File</dt>
              <dd className="truncate text-text-1">{inst.file_name || 'fleet-agent.msi'} · {formatBytes(inst.size)}</dd>
              <dt className="text-text-3">Version</dt>
              <dd className="text-text-1">{inst.version || 'not known'}</dd>
              <dt className="text-text-3">Uploaded</dt>
              <dd className="text-text-1">{formatDateTime(inst.uploaded_at)}{inst.uploaded_by ? ` by ${inst.uploaded_by}` : ''}</dd>
            </dl>
          ) : (
            <p>None yet.</p>
          )}
          {!p.can_store_files && <p className="text-destructive">The server has no folder for installer files (CUSTOM_APP_CATALOG_DIR is not set).</p>}
          {admin && p.can_store_files && (
            <div className="flex flex-col gap-3">
              <FileInput id="agent-installer" file={file} accept=".msi" placeholder="Choose the agent installer (.msi)" disabled={busy} onChange={setFile} />
              <div>
                <Button size="sm" icon={<Upload />} disabled={!file || busy} onClick={upload}>
                  {busy ? 'Uploading…' : inst ? 'Replace installer' : 'Upload installer'}
                </Button>
              </div>
            </div>
          )}
        </div>
      </Card>
    </>
  )
}
