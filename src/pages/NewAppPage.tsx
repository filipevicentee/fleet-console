import GenericFormPage from '../components/GenericFormPage'
import NewItemPage from '../components/NewItemPage'
import { useGroups } from '../api/fleet'
import { withOptions } from '../utils/fieldOptions'
import { FormError, type FieldDef, type FormValues } from '../utils/fields'

// The kind of installer, from the chosen file or else the link's ending ('' when not known yet).
function kindOf(v: FormValues) {
  const name = v.file instanceof File ? v.file.name : String(v.url ?? '').split(/[?#]/)[0]
  return name.match(/\.(msi|exe|msix|pkg)$/i)?.[1].toLowerCase() ?? ''
}

// As in our fork's "Add app" dialog.
const fields: FieldDef[] = [
  {
    name: 'url', label: 'Download link', input: 'text', maxLength: 1000, placeholder: 'https://',
    help: 'Must be signed by its vendor.',
  },
  {
    name: 'file', label: 'Fallback file', input: 'file', accept: '.msi,.exe,.msix,.pkg',
    placeholder: '.msi, .exe or .msix (Windows), .pkg (Mac)',
  },
  { name: 'name', label: 'Name', input: 'text', maxLength: 100 },
  { name: 'version', label: 'Version', input: 'text', maxLength: 50 },
  {
    name: 'install_args', label: 'Silent install options', input: 'text', maxLength: 500,
    help: 'For an .exe, e.g. /S or /quiet /norestart. An .msi always gets /qn /norestart.',
    showIf: (v) => !['msix', 'pkg'].includes(kindOf(v)),
  },
  {
    name: 'remove_old', label: 'Remove the older version too', input: 'checkbox', showIf: (v) => kindOf(v) === 'msix',
    help: 'People lose the settings they had in the old version.',
  },
  { name: 'all_groups', label: 'Offer to all groups, and devices in no group', input: 'checkbox' },
  { name: 'groups', label: 'Offered to', input: 'multiselect', options: [], placeholder: 'Pick groups', required: true, showIf: (v) => !v.all_groups },
  {
    name: 'allow_unsigned', label: 'Allow a file without a vendor signature', input: 'checkbox', showIf: (v) => v.file instanceof File,
  },
]

// TODO: POST /api/latest/fleet/custom/apps (multipart when there is a file).
async function createApp(values: FormValues) {
  const problems: Record<string, string> = {}
  const url = String(values.url ?? '').trim()
  if (!url && !(values.file instanceof File)) problems.url = problems.file = 'Give a download link, a file, or both.'
  if (url && !/^https:\/\/\S+$/i.test(url)) problems.url = 'The link must start with https://.'
  if (values.file instanceof File && values.file.size > 4 * 1024 ** 3) problems.file = 'The file is larger than 4 GB.'
  if (Object.keys(problems).length) throw new FormError('Check the fields marked in red.', problems)
  throw new FormError('Saving is not connected to Fleet yet.')
}

export default function NewAppPage() {
  const groups = useGroups()
  return (
    <NewItemPage parent={{ label: 'Apps', to: '/app-catalog' }} title="New app">
      <GenericFormPage fields={withOptions(fields, { groups: (groups.data ?? []).map((g) => ({ value: g.id, label: g.name })) })} initial={{ all_groups: true }} onSave={createApp} fallbackURL="/app-catalog" />
    </NewItemPage>
  )
}
