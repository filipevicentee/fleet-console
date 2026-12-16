import { getRouteApi } from '@tanstack/react-router'
import { useScript, useScriptContents } from '../../api/fleet'
import { DetailState } from '../../components/Detail'
import GenericFormPage from '../../components/GenericFormPage'
import NewItemPage from '../../components/NewItemPage'
import { deleteScripts, updateScript } from '../../api/actions'
import { scriptEditFields } from '../scriptFields'

const route = getRouteApi('/scripts/$id/edit')

export default function EditScriptPage() {
  const { id } = route.useParams()
  const script = useScript(Number(id))
  const contents = useScriptContents(Number(id))
  const crumb = { label: 'Scripts', to: '/scripts' as const }
  if (!script.data || contents.data === undefined) return <DetailState crumb={crumb} query={script.data ? contents : script} noun="script" />

  const s = script.data
  return (
    <NewItemPage parent={[crumb, { label: s.name, to: '/scripts/$id', params: { id } }]} title="Edit script">
      <GenericFormPage
        fields={scriptEditFields}
        initial={{ id: s.id, script: contents.data }}
        onSave={(v) => updateScript(s.id, s.name, v.script)}
        onDelete={() => deleteScripts([s.id])}
        fallbackURL="/scripts"
        deleteMessage={`Delete the script "${s.name}"? Runs already done keep their results.`}
      />
    </NewItemPage>
  )
}
