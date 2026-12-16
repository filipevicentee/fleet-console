import { getRouteApi } from '@tanstack/react-router'
import { useGroupAssignments, useGroups, useHost, useHostUsedBy } from '../../api/fleet'
import { DetailState } from '../../components/Detail'
import GenericFormPage from '../../components/GenericFormPage'
import NewItemPage from '../../components/NewItemPage'
import { withOptions } from '../../utils/fieldOptions'
import type { FieldDef } from '../../utils/fields'
import { notConnected } from '../placeholder'

const route = getRouteApi('/devices/$id/edit')

// What IT sets on a device; the rest is what the device reports.
const fields: FieldDef[] = [
  { name: 'display_name', label: 'Display name', input: 'text', required: true, maxLength: 255 },
  { name: 'used_by', label: 'Used by', input: 'email', placeholder: 'name@company.com', help: 'Leave empty to remove it.' },
  { name: 'group', label: 'Group', input: 'select', options: [], placeholder: 'No group' },
]

// TODO: PUT /custom/hosts/{id}/name, PUT /hosts/{id}/device_mapping or DELETE /custom/hosts/{id}/used_by,
// PUT /custom/hosts/{id}/group; delete: DELETE /hosts/{id}.
export default function EditDevicePage() {
  const { id } = route.useParams()
  const host = useHost(Number(id))
  const usedBy = useHostUsedBy(Number(id))
  const groups = useGroups()
  const assignments = useGroupAssignments()
  const crumb = { label: 'Devices', to: '/devices' as const }
  const waiting = [host, usedBy, assignments].find((q) => q.isPending || q.error)
  if (!host.data || waiting) return <DetailState crumb={crumb} query={waiting ?? host} noun="device" />

  const d = host.data
  return (
    <NewItemPage parent={[crumb, { label: d.display_name, to: '/devices/$id', params: { id } }]} title="Edit device">
      <GenericFormPage
        fields={withOptions(fields, { group: (groups.data ?? []).map((g) => ({ value: g.id, label: g.name })) })}
        initial={{ id: d.id, display_name: d.display_name, used_by: usedBy.data ?? '', group: assignments.data?.host_groups[id] ?? '' }}
        onSave={notConnected}
        onDelete={notConnected}
        deleteMessage={`Delete ${d.display_name} from Fleet? It comes back as a new device if its agent reports again, without its name, email, group or recovery key.`}
      />
    </NewItemPage>
  )
}
