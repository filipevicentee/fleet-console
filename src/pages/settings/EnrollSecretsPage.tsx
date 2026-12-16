import { useState } from 'react'
import { useNavigate } from '@tanstack/react-router'
import { CirclePlus, Copy, Eye, EyeOff, Pencil, Trash2 } from 'lucide-react'
import DataList, { type ColumnDef } from '../../components/DataList'
import NewItemPage from '../../components/NewItemPage'
import { useEnrollSecrets, useGroups } from '../../api/fleet'
import { deleteEnrollSecret } from '../../api/actions'
import { confirmAction } from '../../utils/feedback'

export type EnrollSecret = { id: string; secret: string; group: string | null; created_at: string }

function SecretCell({ secret }: { secret: string }) {
  const [shown, setShown] = useState(false)
  const iconButton = 'relative z-10 flex size-6 shrink-0 cursor-pointer items-center justify-center rounded-md text-text-3 transition hover:bg-hover hover:text-text-1'
  return (
    <span className="flex items-center gap-2">
      <span className="truncate font-mono text-[13px]">{shown ? secret : '•'.repeat(24)}</span>
      <button type="button" className={iconButton} aria-label={shown ? 'Hide secret' : 'Show secret'} onClick={() => setShown(!shown)}>
        {shown ? <EyeOff className="size-4" strokeWidth={1.5} /> : <Eye className="size-4" strokeWidth={1.5} />}
      </button>
      <button type="button" className={iconButton} aria-label="Copy secret" onClick={() => navigator.clipboard.writeText(secret)}>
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
    <NewItemPage
      parent={{ label: 'Settings', to: '/settings' }}
      title="Enroll secrets"
      actions={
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
    </NewItemPage>
  )
}
