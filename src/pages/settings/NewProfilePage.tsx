import { useNavigate } from '@tanstack/react-router'
import { addProfile } from '../../api/actions'
import { useMdmOn } from '../../api/fleet'
import GenericFormPage from '../../components/GenericFormPage'
import NewItemPage from '../../components/NewItemPage'
import { checkFile, checkMdmOn, newProfileFields } from './profiles'

export default function NewProfilePage() {
  const navigate = useNavigate()
  const mdm = useMdmOn()
  return (
    <NewItemPage
      parent={[{ label: 'Settings', to: '/settings' }, { label: 'Configuration profiles', to: '/settings/profiles' }]}
      title="New profile"
    >
      <GenericFormPage
        fields={newProfileFields}
        onSave={async (v) => {
          checkFile(v.file, ['.mobileconfig', '.json', '.xml'])
          checkMdmOn(v.file, mdm)
          const id = await addProfile(v.file, v.name.trim(), v.description.trim())
          await navigate({ to: '/settings/profiles/$id', params: { id }, replace: true })
        }}
      />
    </NewItemPage>
  )
}
