import { getRouteApi } from '@tanstack/react-router'
import { useEnrollSecrets, useGroup, usePolicies } from '../../api/fleet'
import { DetailState } from '../../components/Detail'
import GenericFormPage from '../../components/GenericFormPage'
import NewItemPage from '../../components/NewItemPage'
import { withOptions } from '../../utils/fieldOptions'
import { groupEditFields } from '../groupFields'
import { deleteGroup, saveGroup } from '../../api/actions'

const route = getRouteApi('/groups/$id/edit')

export default function EditGroupPage() {
  const { id } = route.useParams()
  const group = useGroup(Number(id))
  const policies = usePolicies()
  const secrets = useEnrollSecrets()
  const crumb = { label: 'Groups', to: '/groups' as const }
  if (!group.data || !secrets.data) return <DetailState crumb={crumb} query={group.data ? secrets : group} noun="group" />

  const g = group.data
  const linked = secrets.data.find((s) => s.group_id === g.id)?.id ?? null
  const fields = withOptions(groupEditFields, {
    policy_ids: (policies.data ?? []).map((p) => ({ value: p.id, label: p.name })),
    // A secret puts devices in one group: the ones linked elsewhere are not offered.
    enroll_secret: secrets.data.filter((s) => !s.group_id || s.group_id === g.id).map((s) => ({ value: s.id, label: `${s.secret.slice(0, 6)}…` })),
  })
  return (
    <NewItemPage parent={[crumb, { label: g.name, to: '/groups/$id', params: { id } }]} title="Edit group">
      <GenericFormPage
        fields={fields}
        initial={{ id: g.id, name: g.name, description: g.description, policy_ids: g.policy_ids ?? [], enroll_secret: linked ?? '' }}
        onSave={(v) => saveGroup(g.id, v as Parameters<typeof saveGroup>[1], { policy_ids: g.policy_ids ?? [], enroll_secret: linked })}
        onDelete={() => deleteGroup(g.id)}
        fallbackURL="/groups"
        deleteMessage={g.policy_count ? `"${g.name}" still has policies: take them out first, or they would apply to every device.` : `Delete the group "${g.name}"? Its devices end up in no group.`}
      />
    </NewItemPage>
  )
}
