import { getRouteApi } from '@tanstack/react-router'
import { saveProfile } from '../../api/actions'
import { useProfile } from '../../api/fleet'
import { DetailState } from '../../components/Detail'
import GenericFormPage from '../../components/GenericFormPage'
import NewItemPage from '../../components/NewItemPage'
import NotFound from '../../components/NotFound'
import { checkFile, editProfileFields, extensionOf, useIsBuiltinProfile } from './profiles'

const route = getRouteApi('/settings/profiles/$id/edit')

export default function EditProfilePage() {
  const { id } = route.useParams()
  const navigate = route.useNavigate()
  const profile = useProfile(id)
  const isBuiltin = useIsBuiltinProfile()
  const crumb = [{ label: 'Settings', to: '/settings' as const }, { label: 'Configuration profiles', to: '/settings/profiles' as const }]
  if (!profile.data) return <DetailState crumb={crumb} query={profile} noun="profile" />

  const p = profile.data
  if (isBuiltin(p)) return <NotFound crumb={crumb} failed title="This profile is built in" description="Agent protection keeps it as it is, so it cannot be changed." />
  return (
    <NewItemPage parent={[...crumb, { label: p.name, to: '/settings/profiles/$id', params: { id } }]} title="Edit profile">
      <GenericFormPage
        fields={editProfileFields(p)}
        initial={{ id, name: p.name, description: p.description }}
        onSave={async (v) => {
          const file = v.file instanceof File ? v.file : null
          checkFile(file, [extensionOf(p)])
          await saveProfile(id, file, v.name.trim(), v.description.trim())
          await navigate({ to: '/settings/profiles/$id', params: { id } })
        }}
      />
    </NewItemPage>
  )
}
