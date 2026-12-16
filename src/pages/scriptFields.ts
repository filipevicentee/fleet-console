import { FormError, type FieldDef, type FormValues } from '../utils/fields'

const scriptText: FieldDef = {
  name: 'script', label: 'Script', input: 'code', required: true, placeholder: '#!/bin/sh\n\necho "Hello"',
  help: 'Its output is kept in Fleet, so never put passwords in it.',
}

// Fleet keeps a script as a file: its name's ending says where it runs (.sh on macOS, .ps1 on Windows).
export const scriptFields: FieldDef[] = [
  { name: 'name', label: 'Name', input: 'text', required: true, maxLength: 255, placeholder: 'restart-print-spooler.ps1' },
  scriptText,
]

// Fleet changes only a saved script's text; its name stays.
export const scriptEditFields: FieldDef[] = [scriptText]

export function checkScriptName(values: FormValues) {
  if (!/\.(sh|ps1)$/i.test(values.name)) throw new FormError('Check the fields marked in red.', { name: 'The name must end in .sh or .ps1.' })
}
