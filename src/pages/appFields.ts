import type { AppSettings } from '../api/actions'
import { FormError, type FieldDef, type FormValues } from '../utils/fields'

// The kind of installer: from the chosen file, else the link's ending, else what Fleet has ('' when not known yet).
function kindOf(v: FormValues) {
  const name = v.file instanceof File ? v.file.name : String(v.url ?? '').split(/[?#]/)[0]
  return name.match(/\.(msi|exe|msix|pkg)$/i)?.[1].toLowerCase() ?? String(v.kind ?? '')
}

// As in our fork's "Add app" dialog. Groups come from Fleet.
export const appFields: FieldDef[] = [
  { name: 'kind', label: 'Kind', input: 'text', hidden: true },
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
    name: 'description', label: 'Description', input: 'textarea', maxLength: 300, placeholder: 'What the app is for',
    help: 'Shown to people in the App Catalog on their device.',
  },
  {
    name: 'install_args', label: 'Silent install options', input: 'text', maxLength: 500,
    help: 'For an .exe, e.g. /S or /quiet /norestart. An .msi always gets /qn /norestart.',
    showIf: (v) => !['msix', 'pkg'].includes(kindOf(v)),
  },
  {
    name: 'remove_old', label: 'Remove the older version too', input: 'checkbox', showIf: (v) => kindOf(v) === 'msix',
    help: 'People lose the settings they had in the old version.',
  },
  {
    name: 'fleet_updates', label: 'Fleet updates it', input: 'checkbox',
    help: 'For in-house apps and others without their own updater: Fleet installs the current version on devices that have an older one. Leave off when the app updates itself, or when its installer does not upgrade in place.',
  },
  { name: 'all_groups', label: 'Offer to all groups, and devices in no group', input: 'checkbox' },
  { name: 'groups', label: 'Offered to', input: 'multiselect', options: [], placeholder: 'Pick groups', required: true, showIf: (v) => !v.all_groups },
  {
    name: 'required', label: 'Required', input: 'checkbox',
    help: 'Fleet installs it by itself on every device it is offered to that does not have it, and again if it goes missing.',
  },
  {
    name: 'hidden', label: 'Hide on devices', input: 'checkbox',
    help: 'People do not see it in the App Catalog on their device. Fleet still installs and updates it as set here.',
  },
  {
    name: 'allow_unsigned', label: 'Allow a file without a vendor signature', input: 'checkbox', showIf: (v) => v.file instanceof File,
  },
]

// Which entry of Fleet's software list tells the version each device has. Only on an app that exists:
// a new app is matched by name.
const softwareField: FieldDef = {
  name: 'software_title_id', label: 'Software it points to', input: 'select', options: [], placeholder: 'Pick software',
  help: 'The entry in Fleet\'s software list that this app is. Fleet reads each device\'s installed version from it.',
}

// On an app that exists, a chosen file replaces the one kept now.
export const appEditFields = (fileName: string): FieldDef[] =>
  appFields.flatMap((f) => {
    if (f.name === 'file') return [{ ...f, label: fileName ? 'Replace the fallback file' : 'Add a fallback file', help: fileName ? `Now: ${fileName}` : undefined }]
    return f.name === 'fleet_updates' ? [softwareField, f] : [f]
  })

// `has_file`: the app keeps a file already, so a link is not required.
export function checkApp(values: FormValues, hasFile = false) {
  const problems: Record<string, string> = {}
  const url = String(values.url ?? '').trim()
  if (!url && !hasFile && !(values.file instanceof File)) problems.url = problems.file = 'Give a download link, a file, or both.'
  if (url && !/^https:\/\/\S+$/i.test(url)) problems.url = 'The link must start with https://.'
  if (values.file instanceof File && values.file.size > 4 * 1024 ** 3) problems.file = 'The file is larger than 4 GB.'
  if (Object.keys(problems).length) throw new FormError('Check the fields marked in red.', problems)
}

// The form's values as our fork's app settings: only what the form showed, and no empty name or version
// (a link then gives its own).
export function appSettings(v: FormValues): AppSettings {
  const s: AppSettings = {}
  if ('url' in v) s.url = String(v.url ?? '').trim()
  if (v.name?.trim()) s.name = v.name.trim()
  if (v.version?.trim()) s.version = v.version.trim()
  if ('description' in v) s.description = String(v.description ?? '').trim()
  if ('install_args' in v) s.install_args = String(v.install_args ?? '').trim()
  if ('remove_old' in v) s.remove_old = !!v.remove_old
  if ('fleet_updates' in v) s.fleet_updates = !!v.fleet_updates
  if ('required' in v) s.required = !!v.required
  if ('hidden' in v) s.hidden = !!v.hidden
  if ('software_title_id' in v) s.software_title_id = Number(v.software_title_id) || 0
  s.all_groups = !!v.all_groups
  s.group_ids = v.all_groups ? [] : (v.groups ?? []).map(Number)
  if ('allow_unsigned' in v) s.allow_unsigned = !!v.allow_unsigned
  return s
}
