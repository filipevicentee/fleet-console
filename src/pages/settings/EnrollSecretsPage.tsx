import { useState, type MouseEvent } from 'react'
import { useNavigate } from '@tanstack/react-router'
import { CirclePlus, Copy, Eye, EyeOff, Pencil, Trash2 } from 'lucide-react'
import { deleteEnrollSecret } from '../../api/actions'
import { useConfig, useEnrollSecrets, useGroups } from '../../api/fleet'
import { Button } from '../../components/Button'
import Card from '../../components/Card'
import DataList, { type ColumnDef } from '../../components/DataList'
import Dropdown from '../../components/Dropdown'
import NewItemPage from '../../components/NewItemPage'
import SegmentedControl from '../../components/SegmentedControl'
import { confirmAction, toast } from '../../utils/feedback'
import { installerCommand, type InstallerPlatform } from './installerCommand'

export type EnrollSecret = { id: string; secret: string; group: string | null; created_at: string }

const iconButton = 'relative z-10 flex size-6 shrink-0 cursor-pointer items-center justify-center rounded-md text-text-3 transition hover:bg-hover hover:text-text-1'

// Showing and copying stay in the cell: a click here must not open the row's edit page.
function SecretCell({ secret }: { secret: string }) {
  const [shown, setShown] = useState(false)
  const stop = (run: () => void) => (e: MouseEvent) => {
    e.stopPropagation()
    run()
  }
  return (
    <span className="flex min-w-0 items-center gap-2">
      <span className={`truncate font-mono text-[13px] ${shown ? 'select-all' : ''}`} onClick={(e) => shown && e.stopPropagation()}>
        {shown ? secret : '•'.repeat(24)}
      </span>
      <button type="button" className={iconButton} aria-label={shown ? 'Hide secret' : 'Show secret'} onClick={stop(() => setShown(!shown))}>
        {shown ? <EyeOff className="size-4" strokeWidth={1.5} /> : <Eye className="size-4" strokeWidth={1.5} />}
      </button>
      <button type="button" className={iconButton} aria-label="Copy secret" onClick={stop(() => void navigator.clipboard.writeText(secret).then(() => toast('Secret copied.')))}>
        <Copy className="size-4" strokeWidth={1.5} />
      </button>
    </span>
  )
}

const columns: ColumnDef<EnrollSecret>[] = [
  { key: 'secret', label: 'Secret', width: 'minmax(300px, 2fr)', render: (s) => <SecretCell secret={s.secret} /> },
  { key: 'group', label: 'Puts devices in', width: 'minmax(160px, 1fr)', render: (s) => s.group ?? <span className="text-text-3">No group</span> },
  { key: 'created_at', label: 'Added', width: 'minmax(140px, 1fr)', format: 'date' },
]

// The command that builds an agent installer with one of the secrets (Fleet's "Add hosts" dialog).
function AddHosts({ secrets }: { secrets: EnrollSecret[] }) {
  const config = useConfig()
  const [platform, setPlatform] = useState<InstallerPlatform>('windows')
  const [picked, setPicked] = useState('')
  const secret = secrets.find((s) => s.id === picked) ?? secrets[0]
  const server = (config.data?.server_settings ?? {}) as { server_url?: string; scripts_disabled?: boolean }
  const command = secret && server.server_url ? installerCommand(platform, { serverUrl: server.server_url, secret: secret.secret, scripts: !server.scripts_disabled }) : null

  return (
    <Card title="Add hosts">
      <div className="flex flex-col gap-3">
        <div className="flex flex-wrap items-center gap-3">
          <div className="w-56">
            <SegmentedControl label="Platform" value={platform} onChange={setPlatform} options={[{ value: 'windows', label: 'Windows' }, { value: 'macos', label: 'macOS' }]} />
          </div>
          {secrets.length > 1 && (
            <div className="w-72">
              <Dropdown
                options={secrets.map((s) => ({ value: s.id, label: `${s.secret.slice(0, 6)}… · ${s.group ?? 'No group'}` }))}
                value={secret?.id ?? ''}
                onChange={(v) => setPicked(String(v))}
              />
            </div>
          )}
        </div>
        {!secret ? (
          <span className="text-sm text-text-3">Add an enroll secret first.</span>
        ) : !command ? (
          <span className="text-sm text-text-3">{config.error ? `Could not load from Fleet: ${config.error.message}` : 'Loading…'}</span>
        ) : (
          <>
            <div className="flex items-start gap-2">
              <pre className="min-w-0 flex-1 rounded-lg border border-border bg-hover p-3 font-mono text-[13px] leading-relaxed break-all whitespace-pre-wrap text-text-1">{command.text}</pre>
              <Button variant="outlined" size="sm" icon={<Copy />} onClick={() => void navigator.clipboard.writeText(command.text).then(() => toast('Command copied.'))}>
                Copy
              </Button>
            </div>
            <p className="text-sm text-text-3">{command.help}</p>
          </>
        )}
      </div>
    </Card>
  )
}

// Fleet keeps these in a dialog on the hosts page; the group link is our fork's.
export default function EnrollSecretsPage() {
  const navigate = useNavigate()
  const secrets = useEnrollSecrets()
  const groups = useGroups()
  const rows: EnrollSecret[] = (secrets.data ?? []).map((s) => ({
    id: s.id,
    secret: s.secret,
    group: s.group_id ? (groups.data?.find((g) => g.id === s.group_id)?.name ?? null) : null,
    created_at: s.created_at,
  }))

  return (
    <NewItemPage parent={{ label: 'Settings', to: '/settings' }} title="Enroll">
      <div className="flex flex-col gap-4">
        <Card
          title="Enroll secrets"
          controls={
            <button
              type="button"
              onClick={() => navigate({ to: '/settings/enroll-secrets/new' })}
              className="flex h-8 shrink-0 cursor-pointer items-center gap-2 rounded-lg bg-accent px-3 text-xs text-white transition hover:bg-accent-hover"
            >
              <CirclePlus className="size-4" strokeWidth={1.5} />
              Add Secret
            </button>
          }
        >
          <DataList
            rows={rows}
            columns={columns}
            getId={(s) => s.secret}
            loading={secrets.isPending}
            emptyTitle={secrets.error ? 'Could not load from Fleet' : 'No enroll secrets'}
            emptyDescription={secrets.error ? secrets.error.message : 'New devices cannot enroll until a secret is added.'}
            onRowClick={(s) => navigate({ to: '/settings/enroll-secrets/$id/edit', params: { id: s.id } })}
            rowActions={(s) => [
              { label: 'Edit', icon: Pencil, onSelect: () => navigate({ to: '/settings/enroll-secrets/$id/edit', params: { id: s.id } }) },
              {
                label: 'Delete',
                icon: Trash2,
                destructive: true,
                onSelect: () =>
                  confirmAction({
                    title: 'Delete this enroll secret?',
                    description: `Installers built with it can no longer enroll new devices${s.group ? `, and ${s.group} no longer gets devices by it` : ''}. Devices already enrolled stay.`,
                    confirmLabel: 'Delete',
                    run: () => deleteEnrollSecret(s.secret),
                    done: 'Enroll secret deleted.',
                  }),
              },
            ]}
          />
        </Card>
        <AddHosts secrets={rows} />
      </div>
    </NewItemPage>
  )
}
