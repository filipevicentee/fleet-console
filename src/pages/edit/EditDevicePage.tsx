import { getRouteApi } from '@tanstack/react-router'
import { useGroupAssignments, useGroups, useHost, useHostUsedBy } from '../../api/fleet'
import { DetailState } from '../../components/Detail'
import GenericFormPage from '../../components/GenericFormPage'
import NewItemPage from '../../components/NewItemPage'
import { withOptions } from '../../utils/fieldOptions'
import type { FieldDef } from '../../utils/fields'
import { deleteHosts, setDisplayName, setHostGroup, setUsedBy } from '../../api/actions'
import type { FormValues } from '../../utils/fields'

const route = getRouteApi('/devices/$id/edit')

// What IT sets on a device; the rest is what the device reports.
const fields: FieldDef[] = [
  { name: 'display_name', label: 'Display name', input: 'text', required: true, maxLength: 255 },
  { name: 'used_by', label: 'Used by', input: 'email', placeholder: 'name@company.com', help: 'Leave empty to remove it.' },
  { name: 'group', label: 'Group', input: 'select', options: [], placeholder: 'No group' },
]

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
  const before = { used_by: usedBy.data ?? '', group: assignments.data?.host_groups[id] ?? null }
  // Only what changed is sent: each is its own call.
  const save = async (v: FormValues) => {
    if (v.display_name.trim() !== d.display_name) await setDisplayName(d.id, v.display_name.trim())
    if ((v.used_by ?? '').trim() !== before.used_by) await setUsedBy(d.id, v.used_by ?? '')
    if ((v.group ? Number(v.group) : null) !== before.group) await setHostGroup(d.id, v.group ? Number(v.group) : null)
  }
  return (
    <NewItemPage parent={[crumb, { label: d.display_name, to: '/devices/$id', params: { id } }]} title="Edit device">
      <GenericFormPage
        fields={withOptions(fields, { group: (groups.data ?? []).map((g) => ({ value: g.id, label: g.name })) })}
        initial={{ id: d.id, display_name: d.display_name, used_by: before.used_by, group: before.group ?? '' }}
        onSave={save}
        onDelete={() => deleteHosts([d.id])}
        fallbackURL="/devices"
        deleteMessage={`Delete ${d.display_name} from Fleet? It comes back as a new device if its agent reports again, without its name, email, group or recovery key.`}
      />
    </NewItemPage>
  )
}
