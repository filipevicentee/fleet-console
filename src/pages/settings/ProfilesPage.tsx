import { getRouteApi } from '@tanstack/react-router'
import { ExternalLink, Pencil, ShieldCheck, Trash2 } from 'lucide-react'
import { platformLabel, useMdmOn, useProfiles, type Profile } from '../../api/fleet'
import Badge from '../../components/Badge'
import type { ColumnDef } from '../../components/DataList'
import ListPage from '../../components/ListPage'
import { clientList } from '../../utils/clientList'
import type { ListSearch } from '../../utils/listSearch'
import { askDeleteProfiles, useIsBuiltinProfile } from './profiles'

const route = getRouteApi('/settings/profiles/')

export default function ProfilesPage() {
  const search = route.useSearch()
  const navigate = route.useNavigate()
  const setSearch = (patch: ListSearch) => navigate({ search: (prev) => ({ ...prev, ...patch }), replace: true })
  const isBuiltin = useIsBuiltinProfile()
  const mdm = useMdmOn()
  const on = mdm.apple || mdm.windows
  const profiles = useProfiles(on)
  const { rows, total, matching } = clientList(profiles.data ?? [], search, (p) => [p.name, p.description])

  const columns: ColumnDef<Profile>[] = [
    {
      key: 'name', label: 'Name', width: 'minmax(260px, 1.5fr)',
      render: (p) => (
        <span className="flex min-w-0 items-center gap-2">
          <span className="truncate" title={p.name}>{p.name}</span>
          {isBuiltin(p) && <Badge>Built-in</Badge>}
        </span>
      ),
      exportValue: (p) => p.name,
    },
    { key: 'platform', label: 'Platform', width: '120px', render: (p) => platformLabel(p.platform), exportValue: (p) => platformLabel(p.platform) },
    { key: 'description', label: 'Description', width: 'minmax(220px, 2fr)' },
    { key: 'updated_at', label: 'Last Updated', width: '150px', format: 'relative' },
  ]
  const open = (p: Profile) => navigate({ to: '/settings/profiles/$id', params: { id: p.profile_uuid } })
  const own = (sel: Profile[]) => sel.filter((p) => !isBuiltin(p))
  const setUp = { label: 'MDM settings', icon: <ShieldCheck />, onClick: () => navigate({ to: '/settings/$section', params: { section: 'mdm' } }) }

  return (
    <ListPage
      title="Configuration profiles"
      parent={{ label: 'Settings', to: '/settings' }}
      add={on ? { label: 'New Profile', onClick: () => navigate({ to: '/settings/profiles/new' }) } : undefined}
      link={mdm.loading || (mdm.apple && mdm.windows) ? undefined : setUp}
      exportAs={{ name: 'profiles.csv', rows: matching }}
      search={search}
      setSearch={setSearch}
      searchHint="Name or description"
      columns={columns}
      rows={rows}
      total={total}
      getId={(p) => p.profile_uuid}
      loading={mdm.loading || (on && profiles.isPending)}
      error={mdm.error ?? profiles.error}
      noun="profiles"
      emptyHint={on ? 'Profiles you add show here.' : 'Profiles need MDM, which is off.'}
      onRowClick={open}
      rowActions={(p) => [
        { label: 'Open', icon: ExternalLink, onSelect: () => open(p) },
        ...(isBuiltin(p)
          ? []
          : [
              { label: 'Edit', icon: Pencil, onSelect: () => navigate({ to: '/settings/profiles/$id/edit', params: { id: p.profile_uuid } }) },
              { label: 'Delete', icon: Trash2, destructive: true, onSelect: () => askDeleteProfiles([p]) },
            ]),
      ]}
      bulkActions={(sel) => [{ label: 'Delete', icon: Trash2, destructive: true, disabled: !own(sel).length, onSelect: () => askDeleteProfiles(own(sel)) }]}
    />
  )
}
