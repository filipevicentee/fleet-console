import type { FieldDef } from '../utils/fields'

// As in our fork's "Add group" dialog.
export const groupFields: FieldDef[] = [
  { name: 'name', label: 'Name', input: 'text', required: true, maxLength: 100, placeholder: 'Depot devices' },
  { name: 'description', label: 'Description', input: 'text', maxLength: 255 },
]

// Editing also covers what the group page used to set: its policies and enroll secret. Options come from Fleet.
export const groupEditFields: FieldDef[] = [
  ...groupFields,
  { name: 'policy_ids', label: 'Policies', input: 'multiselect', options: [], placeholder: 'No policies', help: 'Devices in this group get these, plus the policies for every device.' },
  { name: 'enroll_secret', label: 'Enroll secret', input: 'select', options: [], placeholder: 'None', help: 'New devices that enroll with it join this group.' },
]
