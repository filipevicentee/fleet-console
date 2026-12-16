import { useConfig } from '../../api/fleet'
import GenericFormPage, { type GenericFormProps } from '../../components/GenericFormPage'
import type { FormValues } from '../../utils/fields'
import { configValue } from './configValues'

// A settings form that starts from what Fleet has now. Passwords and files are never filled in.
export default function ConfigForm(props: GenericFormProps) {
  const config = useConfig()
  if (config.isPending) return <div className="rounded-2xl border border-border p-6 text-sm text-text-3">Loading…</div>
  if (config.error) return <div className="rounded-2xl border border-border p-6 text-sm text-destructive">Could not load from Fleet: {config.error.message}</div>

  const initial: FormValues = { ...props.initial }
  for (const f of props.fields) {
    if (f.input === 'password' || f.input === 'file') continue
    const v = configValue(config.data, f.name)
    if (v !== undefined && v !== null && v !== '') initial[f.name] = v as FormValues[string]
  }
  return <GenericFormPage {...props} initial={initial} />
}
