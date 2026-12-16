import { getRouteApi } from '@tanstack/react-router'
import { useApps } from '../../api/fleet'
import { DetailState } from '../../components/Detail'
import GenericFormPage from '../../components/GenericFormPage'
import NewItemPage from '../../components/NewItemPage'
import { withOptions } from '../../utils/fieldOptions'
import type { FormValues } from '../../utils/fields'
import { deleteApps, saveApp } from '../../api/actions'
import { appEditFields, appSettings, checkApp } from '../appFields'

const route = getRouteApi('/app-catalog/$id/edit')

export default function EditAppPage() {
  const { id } = route.useParams()
  const apps = useApps()
  const app = apps.data?.apps?.find((a) => String(a.id) === id)
  const crumb = { label: 'Apps', to: '/app-catalog' as const }
  if (!app) return <DetailState crumb={crumb} query={{ isPending: apps.isPending, error: apps.error }} noun="app" />

  const save = async (values: FormValues) => {
    checkApp(values, app.has_file)
    const settings = appSettings(values)
    // The server downloads a link it is sent to check it: only send one that changed.
    if (settings.url === (app.url ?? '')) delete settings.url
    await saveApp(app.id, settings, values.file instanceof File ? values.file : null)
  }
  return (
    <NewItemPage parent={[crumb, { label: app.name, to: '/app-catalog/$id', params: { id } }]} title="Edit app">
      <GenericFormPage
        fields={withOptions(appEditFields(app.has_file ? app.file_name : ''), { groups: (apps.data?.groups ?? []).map((g) => ({ value: g.id, label: g.name })) })}
        initial={{
          id: app.id, kind: app.kind, url: app.url, name: app.name, version: app.version, install_args: app.install_args,
          remove_old: (app as { remove_old?: boolean }).remove_old ?? false, all_groups: app.all_groups, groups: app.group_ids,
        }}
        onSave={save}
        onDelete={() => deleteApps([app.id])}
        fallbackURL="/app-catalog"
        deleteMessage={`Remove "${app.name}" from the catalog? Installs still waiting are called off; devices keep what is installed.`}
      />
    </NewItemPage>
  )
}
