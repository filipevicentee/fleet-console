import { getRouteApi } from '@tanstack/react-router'
import { useApps } from '../../api/fleet'
import { DetailState } from '../../components/Detail'
import GenericFormPage from '../../components/GenericFormPage'
import NewItemPage from '../../components/NewItemPage'
import { withOptions } from '../../utils/fieldOptions'
import { FormError, type FormValues } from '../../utils/fields'
import { appEditFields, checkApp } from '../appFields'
import { notConnected } from '../placeholder'

const route = getRouteApi('/app-catalog/$id/edit')

// TODO: PATCH /custom/apps/{id} {name, version, install_args, all_groups, group_ids, url, remove_old}, then
// POST /custom/apps/{id}/file when a file was chosen; delete: DELETE /custom/apps/{id}.
export default function EditAppPage() {
  const { id } = route.useParams()
  const apps = useApps()
  const app = apps.data?.apps?.find((a) => String(a.id) === id)
  const crumb = { label: 'Apps', to: '/app-catalog' as const }
  if (!app) return <DetailState crumb={crumb} query={{ isPending: apps.isPending, error: apps.error }} noun="app" />

  const save = async (values: FormValues) => {
    checkApp(values, app.has_file)
    throw new FormError('Saving is not connected to Fleet yet.')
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
        onDelete={notConnected}
        deleteMessage={`Remove "${app.name}" from the catalog? Installs still waiting are called off; devices keep what is installed.`}
      />
    </NewItemPage>
  )
}
