import { getRouteApi } from '@tanstack/react-router'
import { useEnrollSecrets, useGroups } from '../../api/fleet'
import { DetailState } from '../../components/Detail'
import GenericFormPage from '../../components/GenericFormPage'
import NewItemPage from '../../components/NewItemPage'
import { withOptions } from '../../utils/fieldOptions'
import type { FieldDef } from '../../utils/fields'
import { deleteEnrollSecret, setSecretGroup } from '../../api/actions'

const route = getRouteApi('/settings/enroll-secrets/$id/edit')

// Fleet cannot change a secret, only add or delete one; what changes is the group it puts devices in.
const fields: FieldDef[] = [{ name: 'group', label: 'Puts devices in', input: 'select', options: [], placeholder: 'No group' }]

export default function EditEnrollSecretPage() {
  const { id } = route.useParams()
  const secrets = useEnrollSecrets()
  const groups = useGroups()
  const secret = secrets.data?.find((s) => s.id === id)
  const crumb = [{ label: 'Settings', to: '/settings' as const }, { label: 'Enroll secrets', to: '/settings/enroll-secrets' as const }]
  if (!secret) return <DetailState crumb={crumb} query={{ isPending: secrets.isPending, error: secrets.error }} noun="enroll secret" />

  return (
    <NewItemPage parent={crumb} title="Edit enroll secret" description={<span className="font-mono">{secret.secret.slice(0, 6)}…</span>}>
      <GenericFormPage
        fields={withOptions(fields, { group: (groups.data ?? []).map((g) => ({ value: g.id, label: g.name })) })}
        initial={{ id: secret.id, group: secret.group_id ?? '' }}
        onSave={(v) => setSecretGroup(secret.id, v.group ? Number(v.group) : null, secret.group_id)}
        onDelete={() => deleteEnrollSecret(secret.secret)}
        fallbackURL="/settings/enroll-secrets"
        deleteMessage="Delete this enroll secret? Installers built with it can no longer enroll devices."
      />
    </NewItemPage>
  )
}
