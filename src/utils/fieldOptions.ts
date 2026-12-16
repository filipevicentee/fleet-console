import type { FieldDef, Option } from './fields'

// Fills in a form's dropdown options that come from Fleet, by field name.
export const withOptions = (fields: FieldDef[], options: Record<string, Option[]>): FieldDef[] =>
  fields.map((f) => (options[f.name] ? { ...f, options: options[f.name] } : f))
