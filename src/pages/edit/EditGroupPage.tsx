import { getRouteApi } from '@tanstack/react-router'
import { useEnrollSecrets, useGroup, usePolicies } from '../../api/fleet'
import { DetailState } from '../../components/Detail'
import GenericFormPage from '../../components/GenericFormPage'
import NewItemPage from '../../components/NewItemPage'
import { withOptions } from '../../utils/fieldOptions'
import { groupEditFields } from '../groupFields'
import { notConnected } from '../placeholder'

const route = getRouteApi('/groups/$id/edit')

// TODO: PATCH /custom/groups/{id} {name, description}, PUT .../policies {policy_ids}, PUT .../enroll_secret {secret_id};
// delete: DELETE /custom/groups/{id} (refused while the group has policies).
export default function EditGroupPage() {
  const { id } = route.useParams()
  const group = useGroup(Number(id))
  const policies = usePolicies()
  const secrets = useEnrollSecrets()
  const crumb = { label: 'Groups', to: '/groups' as const }
  if (!group.data || !secrets.data) return <DetailState crumb={crumb} query={group.data ? secrets : group} noun="group" />

  const g = group.data
  const fields = withOptions(groupEditFields, {
    policy_ids: (policies.data ?? []).map((p) => ({ value: p.id, label: p.name })),
    // A secret puts devices in one group: the ones linked elsewhere are not offered.
    enroll_secret: secrets.data.filter((s) => !s.group_id || s.group_id === g.id).map((s) => ({ value: s.id, label: `${s.secret.slice(0, 6)}…` })),
  })
  return (
    <NewItemPage parent={[crumb, { label: g.name, to: '/groups/$id', params: { id } }]} title="Edit group">
      <GenericFormPage
        fields={fields}
        initial={{ id: g.id, name: g.name, description: g.description, policy_ids: g.policy_ids ?? [], enroll_secret: secrets.data.find((s) => s.group_id === g.id)?.id ?? '' }}
        onSave={notConnected}
        onDelete={notConnected}
        deleteMessage={`Delete the group "${g.name}"? Its devices end up in no group.`}
      />
    </NewItemPage>
  )
}
