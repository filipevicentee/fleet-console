import { getRouteApi } from '@tanstack/react-router'
import { useAllSoftwareTitles, useApps } from '../../api/fleet'
import { DetailState } from '../../components/Detail'
import GenericFormPage from '../../components/GenericFormPage'
import NewItemPage from '../../components/NewItemPage'
import { withOptions } from '../../utils/fieldOptions'
import { groupOptions } from '../../utils/groupChoice'
import type { FormValues } from '../../utils/fields'
import { deleteApps, saveApp } from '../../api/actions'
import { appEditFields, appSettings, checkApp } from '../appFields'
import { softwareSource } from '../../utils/software'

const route = getRouteApi('/app-catalog/$id/edit')

export default function EditAppPage() {
  const { id } = route.useParams()
  const apps = useApps()
  const app = apps.data?.apps?.find((a) => String(a.id) === id)
  const titles = useAllSoftwareTitles()
  const crumb = { label: 'Apps', to: '/app-catalog' as const }
  if (!app) return <DetailState crumb={crumb} query={{ isPending: apps.isPending, error: apps.error }} noun="app" />

  const save = async (values: FormValues) => {
    checkApp(values, app.has_file)
    const settings = appSettings(values)
    // Sent only when IT changed it: sending the automatic match back would turn it into a choice by hand.
    if (settings.software_title_id === (app.software_title_manual ? app.software_title_id : 0)) delete settings.software_title_id
    // The server downloads a link it is sent to check it: only send one that changed.
    if (settings.url === (app.url ?? '')) delete settings.url
    await saveApp(app.id, settings, values.file instanceof File ? values.file : null)
  }
  return (
    <NewItemPage parent={[crumb, { label: app.name, to: '/app-catalog/$id', params: { id } }]} title="Edit app">
      <GenericFormPage
        fields={withOptions(appEditFields(app.has_file ? app.file_name : ''), {
          groups: groupOptions(apps.data?.groups),
          software_title_id: [
            { value: 0, label: app.software_title_manual || !app.software_title_id ? 'Automatic (by name)' : `Automatic (by name): ${app.software_title_name}` },
            ...(titles.data ?? []).map((t) => ({ value: t.id, label: `${t.display_name || t.name} (${softwareSource(t.source)})` })),
          ],
        })}
        initial={{
          id: app.id, kind: app.kind, url: app.url, name: app.name, version: app.version, description: app.description ?? '', install_args: app.install_args,
          remove_old: app.remove_old ?? false, groups: app.all_groups ? [] : app.group_ids,
          fleet_updates: app.fleet_updates, required: app.required ?? false, hidden: app.hidden ?? false, software_title_id: app.software_title_manual ? app.software_title_id : 0,
        }}
        onSave={save}
        onDelete={() => deleteApps([app.id])}
        fallbackURL="/app-catalog"
        deleteMessage={`Remove "${app.name}" from the catalog? Installs still waiting are called off; devices keep what is installed.`}
      />
    </NewItemPage>
  )
}
