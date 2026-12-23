import { deleteProfiles } from '../../api/actions'
import { isMac, useAgentProtection, type Profile } from '../../api/fleet'
import { confirmAction } from '../../utils/feedback'
import { FormError, type FieldDef } from '../../utils/fields'

// Agent protection makes this one and puts it back when it is changed or gone. Its name is the server's.
const PROTECTION_PROFILE = 'Keep MDM connected (agent protection)'
export function useIsBuiltinProfile() {
  const protection = useAgentProtection()
  return (p: Profile) => p.name === PROTECTION_PROFILE && protection.data?.enabled !== false
}

const nameField: FieldDef = { name: 'name', label: 'Name', input: 'text', maxLength: 255, placeholder: 'Wi-Fi' }
const descriptionField: FieldDef = { name: 'description', label: 'Description', input: 'textarea', maxLength: 1023, placeholder: 'Add description here.' }

const fileField = (accept: string, help: string): FieldDef => ({ name: 'file', label: 'File', input: 'file', accept, help })
export const newProfileFields: FieldDef[] = [
  { ...fileField('.mobileconfig,.json,.xml', 'macOS: .mobileconfig, or .json for a declaration. Windows: .xml. Fleet keeps the file as it is, so never put passwords in it.'), required: true },
  { ...nameField, help: "Leave empty to use the file's own name." },
  descriptionField,
]
export const editProfileFields = (p: Profile): FieldDef[] => [
  { ...fileField(extensionOf(p), 'Leave empty to keep the current one. A new one goes to the devices again.'), label: 'New file', placeholder: 'Keep the current file' },
  { ...nameField, required: true },
  descriptionField,
]

// Fleet does not say which kind of Mac profile it is; a declaration's ID starts with a "d".
export const extensionOf = (p: Profile) => (isMac(p.platform) ? (p.profile_uuid.startsWith('d') ? '.json' : '.mobileconfig') : p.platform === 'windows' ? '.xml' : '.json')

// The browser lets any file through once "all files" is picked.
export function checkFile(file: File | null, allowed: string[]) {
  if (file && !allowed.some((ext) => file.name.toLowerCase().endsWith(ext))) {
    throw new FormError('Check the fields marked in red.', { file: `The file must end in ${allowed.join(' or ')}.` })
  }
}

export function checkMdmOn(file: File, mdm: { apple: boolean; windows: boolean; loading: boolean }) {
  const windows = file.name.toLowerCase().endsWith('.xml')
  if (!mdm.loading && !(windows ? mdm.windows : mdm.apple)) {
    throw new FormError('Check the fields marked in red.', { file: `${windows ? 'Windows' : 'Apple'} MDM is off, so Fleet refuses files for ${windows ? 'Windows' : 'macOS'}. Turn it on under Settings, MDM.` })
  }
}

export function askDeleteProfiles(profiles: Profile[], after?: () => void) {
  confirmAction({
    title: profiles.length === 1 ? `Delete "${profiles[0].name}"?` : `Delete ${profiles.length} profiles?`,
    description: `Fleet takes ${profiles.length === 1 ? 'it' : 'them'} off every device. On Windows, a setting can stay as the profile left it.`,
    confirmLabel: 'Delete',
    run: async () => {
      await deleteProfiles(profiles.map((p) => p.profile_uuid))
      after?.()
    },
    done: profiles.length === 1 ? 'Profile deleted.' : 'Profiles deleted.',
  })
}
