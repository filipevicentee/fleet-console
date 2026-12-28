import { getRouteApi } from '@tanstack/react-router'
import { useState } from 'react'
import { Link, useNavigate } from '@tanstack/react-router'
import { FileUp, Pencil, RefreshCw, Trash2 } from 'lucide-react'
import { canEdit, useMe } from '../api/auth'
import { currentVersionText, useAppDevices, useApps, type AppDevice, type CatalogApp } from '../api/fleet'
import Card from '../components/Card'
import DataList, { type ColumnDef } from '../components/DataList'
import Badge from '../components/Badge'
import { Button } from '../components/Button'
import { DetailHeader, DetailState, Facts, type Fact } from '../components/Detail'
import { formatBytes, formatDateTime, formatRelative } from '../utils/format'
import { EVERY_DEVICE, groupNames } from '../utils/groupChoice'
import { checkAppLink, deleteApps, installApp, removeAppFile } from '../api/actions'
import { confirmAction, runAction } from '../utils/feedback'
import { PAGE_SIZES } from '../utils/pagination'

const route = getRouteApi('/app-catalog/$id/')

const KINDS: Record<string, string> = { msi: 'Windows Installer (.msi)', exe: 'Installer program (.exe)', msix: 'App package (.msix)', pkg: 'macOS package (.pkg)' }

const linkClass = 'text-accent hover:underline'

// Who has the app and on which version, from Fleet's software inventory.
function Devices({ app, editable }: { app: CatalogApp; editable: boolean }) {
  const navigate = useNavigate()
  const devices = useAppDevices(app.id, app.software_title_id > 0)
  const [page, setPage] = useState(1)
  const [per, setPer] = useState<number>(PAGE_SIZES[0])
  const all = devices.data ?? []
  // Behind first: those are the ones to look at.
  const sorted = [...all].sort((a, b) => Number(b.behind) - Number(a.behind))
  const update = (d: AppDevice) =>
    confirmAction({
      title: `Update ${app.name} on ${d.name}?`,
      description: `Fleet installs the current version (${currentVersionText(app)}) over ${d.version || 'what is there'}, when the device is online.`,
      confirmLabel: 'Update',
      run: () => installApp(app.id, d.host_id),
      done: 'Update asked for.',
    })
  const columns: ColumnDef<AppDevice>[] = [
    { key: 'name', label: 'Device', width: 'minmax(180px, 2fr)' },
    { key: 'version', label: 'Installed', width: 'minmax(120px, 1fr)', render: (d) => d.version || '-' },
    {
      key: 'behind', label: 'Status', width: 'minmax(220px, 1.6fr)',
      render: (d) =>
        d.installing ? <Badge color="blue">Installing</Badge>
        : d.behind ? <span className="flex items-center gap-2"><Badge color="yellow">Update available</Badge>{d.behind_since && <span className="text-xs text-text-3">since {formatRelative(d.behind_since)}</span>}</span>
        : app.version_state === 'verified' ? <Badge color="green">Current</Badge>
        : <span className="text-text-3">-</span>,
      exportValue: (d) => (d.behind ? 'Update available' : ''),
    },
    {
      key: 'update', label: '', width: '110px',
      render: (d) =>
        editable && d.behind && !d.installing ? (
          <Button size="sm" variant="outlined" onClick={(e) => { e.stopPropagation(); update(d) }}>Update</Button>
        ) : null,
      exportValue: () => '',
    },
  ]
  const versions = app.versions ?? []
  return (
    <Card title={app.devices_behind ? `Devices · ${app.devices_installed} installed, ${app.devices_behind} behind` : `Devices · ${app.devices_installed} installed`}>
      {!app.software_title_id ? (
        <span className="text-sm text-text-3">
          Fleet has not found this app in its software list yet, so it cannot tell which devices have it. It looks again every few minutes; you can also pick the entry under Edit.
        </span>
      ) : (
        <>
          {versions.length > 0 && (
            <div className="flex flex-wrap gap-2">
              {versions.map((v) => (
                <Badge key={v.version} color={v.behind ? 'yellow' : 'gray'}>{v.version || 'No version'}: {v.devices} {v.devices === 1 ? 'device' : 'devices'}</Badge>
              ))}
            </div>
          )}
          <DataList
            rows={sorted.slice((page - 1) * per, page * per)}
            columns={columns}
            getId={(d) => d.host_id}
            onRowClick={(d) => navigate({ to: '/devices/$id', params: { id: String(d.host_id) } })}
            loading={devices.isPending}
            emptyTitle={devices.error ? 'Could not load from Fleet' : 'No device reports this app'}
            emptyDescription={devices.error?.message ?? 'Devices report their software about once an hour.'}
            pagination={{ page, perPage: per, total: sorted.length, onPageChange: setPage, onPerPageChange: (n) => { setPer(n); setPage(1) } }}
          />
        </>
      )}
    </Card>
  )
}

export default function AppPage() {
  const { id } = route.useParams()
  const { data: me } = useMe()
  const navigate = route.useNavigate()
  const edit = () => navigate({ to: '/app-catalog/$id/edit', params: { id } })
  const apps = useApps()
  const app = apps.data?.apps?.find((a) => String(a.id) === id)
  const crumb = { label: 'Apps', to: '/app-catalog' as const }
  if (!app) return <DetailState crumb={crumb} query={{ isPending: apps.isPending, error: apps.error }} noun="app" />

  const groups = app.all_groups ? EVERY_DEVICE : groupNames(app.group_ids, apps.data?.groups).join(', ') || 'Nobody'
  const editable = canEdit(me)
  const facts: Fact[] = [
    ['Platform', app.platform === 'windows' ? 'Windows' : 'macOS'],
    ['Kind', KINDS[app.kind] ?? app.kind],
    ['Current version', currentVersionText(app), app.version_state === 'not_verified' ? { tone: 'red' } : undefined],
    ...(app.version && app.version !== app.current_version ? [['Version shown to people', app.version] as Fact] : []),
    [
      'Software it points to',
      app.software_title_id
        ? <Link to="/software/titles/$id" params={{ id: String(app.software_title_id) }} className={linkClass}>{app.software_title_name || 'Open'}{app.software_title_manual ? '' : ' (by name)'}</Link>
        : 'Not found yet',
    ],
    ['Updates', app.fleet_updates ? 'Fleet updates it' : 'The app updates itself (warnings only)'],
    ['Offered to', groups],
    ['Required', app.required ? 'Yes, Fleet installs it where it is missing' : 'No'],
    ['Shown on devices', app.hidden ? 'No, hidden in the App Catalog there' : 'Yes'],
    ['Installed from', app.url && app.has_file ? 'Link, then file' : app.url ? 'Link' : 'File'],
    ['Install options', app.install_args],
    ...(app.description ? [['Description', app.description, { wide: true }] as Fact] : []),
    // IT's own text, shown to read and copy.
    ...(app.url
      ? ([
          ['Download link', <span className="select-all">{app.url}</span>, { wide: true }],
          ['Link signed by', app.url_signer],
          ['Link checked', app.link_checked_at ? formatDateTime(app.link_checked_at) : ''],
        ] as Fact[])
      : []),
    ...(app.link_check_problem
      ? [['Link not verified', `${app.link_check_problem}.${app.link_rechecked_at ? ` Tried ${formatRelative(app.link_rechecked_at)}; Fleet tries again every day.` : ''}`, { wide: true, tone: 'red' }] as Fact]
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
        badges={
          <>
            {app.required && <Badge color="blue">Required</Badge>}
            {app.hidden && <Badge>Hidden</Badge>}
            {app.link_problem && <Badge color="red">Link failed</Badge>}
            {app.version_state === 'not_verified' && <Badge color="red">Not verified</Badge>}
            {app.devices_behind > 0 && <Badge color="yellow">{app.devices_behind} {app.devices_behind === 1 ? 'device' : 'devices'} behind</Badge>}
          </>
        }
        actions={
          editable && (
            <>
              <Button size="sm" variant="outlined" icon={<Pencil />} onClick={edit}>Edit</Button>
              <Button size="sm" variant="outlined" icon={<FileUp />} onClick={edit}>{app.has_file ? 'Replace file' : 'Add file'}</Button>
              {app.url && (
                <Button size="sm" variant="outlined" icon={<RefreshCw />} onClick={() => runAction(() => checkAppLink(app.id), 'Link checked.')}>Check link now</Button>
              )}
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
      {app.version_state && <Devices app={app} editable={editable} />}
    </div>
  )
}
