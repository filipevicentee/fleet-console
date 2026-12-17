import { useConfig } from '../../api/fleet'
import GenericFormPage, { type GenericFormProps } from '../../components/GenericFormPage'
import type { FormValues } from '../../utils/fields'
import { configValue } from './configValues'
import PageLoading from '../../components/PageLoading'

// A settings form that starts from what Fleet has now. Passwords and files are never filled in.
export default function ConfigForm(props: GenericFormProps) {
  const config = useConfig()
  if (config.isPending) return <PageLoading />
  if (config.error) return <div className="rounded-2xl border border-border p-6 text-sm text-destructive">Could not load from Fleet: {config.error.message}</div>

  const initial: FormValues = { ...props.initial }
  const fields = props.fields.map((f) => {
    if (f.input === 'password' || f.input === 'file') return f
    const v = configValue(config.data, f.name)
    if (v === undefined || v === null || v === '') return f
    // Fleet keeps 0 for a choice never made: the form's own default stays. Another value
    // that is not in the list (set through the API) is added to it, so it is not lost.
    if (f.input === 'select' && f.options && !f.options.some((o) => String(o.value) === String(v))) {
      if (v === 0) return f
      initial[f.name] = v as FormValues[string]
      return { ...f, options: [...f.options, { value: v as string | number, label: String(v) }] }
    }
    initial[f.name] = v as FormValues[string]
    return f
  })
  return <GenericFormPage {...props} fields={fields} initial={initial} />
}
