import { getRouteApi } from '@tanstack/react-router'
import { FileUp, Pencil, Trash2 } from 'lucide-react'
import { canEdit, useMe } from '../api/auth'
import { useApps } from '../api/fleet'
import Badge from '../components/Badge'
import { Button } from '../components/Button'
import { DetailHeader, DetailState, Facts, type Fact } from '../components/Detail'
import { formatBytes, formatDateTime } from '../utils/format'
import { deleteApps, removeAppFile } from '../api/actions'
import { confirmAction } from '../utils/feedback'

const route = getRouteApi('/app-catalog/$id/')

const KINDS: Record<string, string> = { msi: 'Windows Installer (.msi)', exe: 'Installer program (.exe)', msix: 'App package (.msix)', pkg: 'macOS package (.pkg)' }

export default function AppPage() {
  const { id } = route.useParams()
  const { data: me } = useMe()
  const navigate = route.useNavigate()
  const edit = () => navigate({ to: '/app-catalog/$id/edit', params: { id } })
  const apps = useApps()
  const app = apps.data?.apps?.find((a) => String(a.id) === id)
  const crumb = { label: 'Apps', to: '/app-catalog' as const }
  if (!app) return <DetailState crumb={crumb} query={{ isPending: apps.isPending, error: apps.error }} noun="app" />

  const groups = app.all_groups ? 'Every device' : app.group_ids.map((g) => apps.data?.groups?.find((x) => x.id === g)?.name).filter(Boolean).join(', ') || 'No group'
  const editable = canEdit(me)
  const facts: Fact[] = [
    ['Platform', app.platform === 'windows' ? 'Windows' : 'macOS'],
    ['Kind', KINDS[app.kind] ?? app.kind],
    ['Version', app.version],
    ['Offered to', groups],
    ['Installed from', app.url && app.has_file ? 'Link, then file' : app.url ? 'Link' : 'File'],
    ['Install options', app.install_args],
    // IT's own text, shown to read and copy.
    ...(app.url
      ? ([
          ['Download link', <span className="select-all">{app.url}</span>, { wide: true }],
          ['Link signed by', app.url_signer],
          ['Link checked', app.link_checked_at ? formatDateTime(app.link_checked_at) : ''],
        ] as Fact[])
      : []),
    ...(app.link_problem ? [['Link problem', app.link_problem, { wide: true, tone: 'red' }] as Fact] : []),
    ...(app.has_file
      ? ([
          ['Fallback file', app.file_name],
          ['Size', formatBytes(app.size)],
          ['File signed by', app.signer || 'Not signed'],
          ['Uploaded', `${formatDateTime(app.uploaded_at)}${app.uploaded_by ? ` by ${app.uploaded_by}` : ''}`],
          ['SHA-256', <span className="font-mono text-xs select-all">{app.sha256}</span>, { wide: true }],
        ] as Fact[])
      : []),
  ]

  return (
    <div className="flex flex-col gap-4 p-6">
      <DetailHeader
        crumb={crumb}
        title={app.name}
        badges={app.link_problem ? <Badge color="red">Link failed</Badge> : null}
        actions={
          editable && (
            <>
              <Button size="sm" variant="outlined" icon={<Pencil />} onClick={edit}>Edit</Button>
              <Button size="sm" variant="outlined" icon={<FileUp />} onClick={edit}>{app.has_file ? 'Replace file' : 'Add file'}</Button>
              {app.has_file && app.url && (
                <Button
                  size="sm"
                  variant="outlined"
                  onClick={() =>
                  confirmAction({
                    title: 'Remove the fallback file?',
                    description: 'Devices then install only from the download link. If the link fails, the install fails.',
                    confirmLabel: 'Remove file',
                    run: async () => {
                      await removeAppFile(app.id)
                    },
                    done: 'File removed.',
                  })
                }
                >
                  Remove file
                </Button>
              )}
              <Button size="sm" variant="red-outlined" icon={<Trash2 />}
                onClick={() =>
                  confirmAction({
                    title: `Remove "${app.name}"?`,
                    description: 'Installs still waiting are called off. Nothing is uninstalled from devices.',
                    confirmLabel: 'Remove',
                    run: async () => {
                      await deleteApps([app.id])
                      navigate({ to: '/app-catalog' })
                    },
                    done: 'App removed.',
                  })
                }
              >
                Remove
              </Button>
            </>
          )
        }
      />
      <Facts items={facts} />
    </div>
  )
}
