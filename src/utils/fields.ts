export type InputKind =
  | 'text'
  | 'email'
  | 'password' // hidden as typed, never filled in by the browser
  | 'number'
  | 'textarea'
  | 'code' // monospace text, for SQL and scripts
  | 'select'
  | 'multiselect'
  | 'checkbox'
  | 'checkboxes' // several ticks, value is the array of ticked option values
  | 'segmented' // one choice out of a few, shown side by side
  | 'date'
  | 'datetime'
  | 'file' // value is the chosen File, or null
export type Option = { value: string | number; label: string; color?: string } // color: optional dot before the label

export type FormValues = Record<string, any> // eslint-disable-line @typescript-eslint/no-explicit-any

export type FieldDef = {
  name: string
  label: string
  input: InputKind
  placeholder?: string
  help?: string // grey line under the field
  required?: boolean
  maxLength?: number
  accept?: string // file input: e.g. '.msi,.exe'
  options?: Option[]
  hidden?: boolean // not shown, but its value is still saved
  showIf?: (values: FormValues) => boolean // shown (and saved) only while this is true
}

// Thrown by a form's onSave / onDelete; `fields` puts a message under the named fields.
export class FormError extends Error {
  fields: Record<string, string>
  constructor(message: string, fields: Record<string, string> = {}) {
    super(message)
    this.fields = fields
  }
}

export const inputClass =
  'w-full rounded-lg border border-border bg-bg px-3 py-2 text-sm text-text-1 placeholder:text-text-3 transition focus:border-accent focus:ring-2 focus:ring-active focus:outline-none disabled:cursor-not-allowed disabled:opacity-70'
