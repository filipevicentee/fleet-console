import { getRouteApi } from '@tanstack/react-router'
import { Download, Pencil, Trash2 } from 'lucide-react'
import { platformLabel, PROFILE_FAILURES_SHOWN, useProfile, useProfileFailures, useProfileStatus, useProfileText, type ProfileFailure } from '../../api/fleet'
import Badge from '../../components/Badge'
import { Button } from '../../components/Button'
import Card from '../../components/Card'
import DataList, { type ColumnDef } from '../../components/DataList'
import { CodeBlock, DetailHeader, DetailState, Facts } from '../../components/Detail'
import { formatDateTime, formatRelative } from '../../utils/format'
import { askDeleteProfiles, extensionOf, useIsBuiltinProfile } from './profiles'

const route = getRouteApi('/settings/profiles/$id/')

const failureColumns: ColumnDef<ProfileFailure>[] = [
  { key: 'name', label: 'Device', width: 'minmax(180px, 1fr)' },
  { key: 'reason', label: 'What the device said', width: 'minmax(260px, 3fr)', render: (f) => (f.reason ? <span title={f.reason}>{f.reason}</span> : <span className="text-text-3">-</span>) },
]

function download(name: string, text: string) {
  const url = URL.createObjectURL(new Blob([text], { type: 'application/octet-stream' }))
  Object.assign(document.createElement('a'), { href: url, download: name }).click()
  URL.revokeObjectURL(url)
}

export default function ProfilePage() {
  const { id } = route.useParams()
  const navigate = route.useNavigate()
  const profile = useProfile(id)
  const file = useProfileText(id)
  const status = useProfileStatus(id)
  const failures = useProfileFailures(id, !!status.data?.failed)
  const isBuiltin = useIsBuiltinProfile()
  const crumb = [{ label: 'Settings', to: '/settings' as const }, { label: 'Configuration profiles', to: '/settings/profiles' as const }]
  if (!profile.data) return <DetailState crumb={crumb} query={profile} noun="profile" />

  const p = profile.data
  const builtin = isBuiltin(p)
  const s = status.data

  return (
    <div className="flex flex-col gap-4 p-6">
      <DetailHeader
        crumb={crumb}
        title={p.name}
        badges={builtin && <Badge>Built-in</Badge>}
        subtitle={builtin ? 'Agent protection keeps this one as it is. It goes when agent protection is turned off.' : p.description}
        actions={
          <>
            <Button size="sm" variant="outlined" icon={<Download />} disabled={!file.data} onClick={() => file.data && download(p.name + extensionOf(p), file.data)}>
              Download
            </Button>
            {!builtin && (
              <>
                <Button size="sm" variant="outlined" icon={<Pencil />} onClick={() => navigate({ to: '/settings/profiles/$id/edit', params: { id } })}>Edit</Button>
                <Button size="sm" variant="red-outlined" icon={<Trash2 />} onClick={() => askDeleteProfiles([p], () => navigate({ to: '/settings/profiles' }))}>Delete</Button>
              </>
            )}
          </>
        }
      />
      <Facts
        items={[
          ['Platform', platformLabel(p.platform)],
          ...(p.identifier ? [['Identifier', p.identifier] as [string, string]] : []),
          ...(p.scope ? [['Applies to', p.scope === 'User' ? 'The signed-in user' : 'The whole Mac'] as [string, string]] : []),
          ['Added', formatDateTime(p.created_at)],
          ['Last updated', formatRelative(p.updated_at)],
        ]}
      />
      {status.error ? (
        <Card title="On the devices"><span className="text-sm text-destructive">{status.error.message}</span></Card>
      ) : (
        <Facts
          title="On the devices"
          items={[
            ['In place', s?.verified],
            ['Taken, being checked', s?.verifying],
            ['Waiting for the device', s?.pending],
            ['Failed', s?.failed, { tone: s?.failed ? 'red' : undefined }],
          ]}
        />
      )}
      {!!s?.failed && (
        <Card title={s.failed > PROFILE_FAILURES_SHOWN ? `Failed on · first ${PROFILE_FAILURES_SHOWN} of ${s.failed}` : 'Failed on'}>
          <DataList
            rows={failures.data ?? []}
            columns={failureColumns}
            getId={(f) => f.id}
            loading={failures.isPending}
            onRowClick={(f) => navigate({ to: '/devices/$id', params: { id: String(f.id) } })}
            emptyTitle={failures.error ? 'Could not load from Fleet' : 'No device'}
            emptyDescription={failures.error?.message}
          />
        </Card>
      )}
      <Card title="File">
        {file.error ? <span className="text-sm text-destructive">{file.error.message}</span>
          : <CodeBlock text={file.data} empty={file.isPending ? 'Loading…' : 'The file is empty.'} />}
      </Card>
    </div>
  )
}
