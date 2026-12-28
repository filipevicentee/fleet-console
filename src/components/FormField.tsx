import { useId, type ReactNode } from 'react'
import Checkbox from './Checkbox'
import Dropdown from './Dropdown'
import FileInput from './FileInput'
import SegmentedControl from './SegmentedControl'
import { inputClass, type FieldDef } from '../utils/fields'

type Props = { field: FieldDef; value: any; onChange: (v: any) => void; disabled?: boolean; error?: string } // eslint-disable-line @typescript-eslint/no-explicit-any

// An optional choice can be taken back: its placeholder ("No group") is an entry of the list too.
const selectOptions = (field: FieldDef) => [
  ...(!field.required && field.placeholder ? [{ value: '', label: field.placeholder }] : []),
  ...(field.options ?? []),
]

export default function FormField({ field, value, onChange, disabled, error }: Props) {
  const id = useId()
  const describedBy = [field.help && `${id}-help`, error && `${id}-error`].filter(Boolean).join(' ') || undefined
  const common = { id, disabled, 'aria-invalid': !!error, 'aria-describedby': describedBy, maxLength: field.maxLength }
  const box = `${inputClass} ${error ? 'border-destructive' : ''}`
  let control: ReactNode = null

  switch (field.input) {
    case 'text':
    case 'email':
    case 'number':
      control = <input {...common} type={field.input} placeholder={field.placeholder} className={box} value={value ?? ''} onChange={(e) => onChange(e.target.value)} />
      break
    case 'password':
      control = <input {...common} type="password" autoComplete="new-password" placeholder={field.placeholder} className={box} value={value ?? ''} onChange={(e) => onChange(e.target.value)} />
      break
    case 'textarea':
      control = <textarea {...common} placeholder={field.placeholder} className={`${box} min-h-24`} value={value ?? ''} onChange={(e) => onChange(e.target.value)} />
      break
    case 'code':
      control = (
        <textarea
          {...common}
          spellCheck={false}
          autoCapitalize="off"
          autoCorrect="off"
          placeholder={field.placeholder}
          className={`${box} min-h-40 font-mono text-[13px] leading-relaxed`}
          value={value ?? ''}
          onChange={(e) => onChange(e.target.value)}
        />
      )
      break
    case 'select':
      control = <Dropdown options={selectOptions(field)} value={value ?? ''} onChange={onChange} placeholder={field.placeholder} disabled={disabled} searchable />
      break
    case 'multiselect':
      control = <Dropdown options={field.options ?? []} value={Array.isArray(value) ? value : []} onChange={onChange} placeholder={field.placeholder} disabled={disabled} searchable multiple />
      break
    case 'checkbox':
      control = (
        <label className={`flex w-fit items-center gap-2 ${disabled ? 'cursor-not-allowed opacity-70' : 'cursor-pointer'}`}>
          <Checkbox checked={!!value} onChange={onChange} label={field.label} disabled={disabled} />
          <span className="text-sm text-text-1">{field.label}</span>
        </label>
      )
      break
    case 'file':
      control = <FileInput id={id} file={value instanceof File ? value : null} accept={field.accept} placeholder={field.placeholder} disabled={disabled} onChange={onChange} />
      break
    case 'checkboxes': {
      const ticked: (string | number)[] = Array.isArray(value) ? value : []
      control = (
        <div role="group" aria-labelledby={`${id}-label`} aria-describedby={describedBy} className="flex flex-wrap gap-x-6 gap-y-2 py-1">
          {(field.options ?? []).map((o) => (
            <label key={o.value} className={`flex items-center gap-2 ${disabled ? 'cursor-not-allowed opacity-70' : 'cursor-pointer'}`}>
              <Checkbox
                checked={ticked.includes(o.value)}
                onChange={(on) => onChange(on ? [...ticked, o.value] : ticked.filter((v) => v !== o.value))}
                label={o.label}
                disabled={disabled}
              />
              <span className="text-sm text-text-1">{o.label}</span>
            </label>
          ))}
        </div>
      )
      break
    }
    case 'segmented':
      control = (
        <div className="w-fit max-w-full" aria-describedby={describedBy}>
          <SegmentedControl
            label={field.label}
            options={(field.options ?? []).map((o) => ({ value: String(o.value), label: o.label }))}
            value={String(value ?? '')}
            onChange={(v) => !disabled && onChange(v)}
          />
        </div>
      )
      break
    case 'date':
      control = <input {...common} type="date" className={box} value={value ? String(value).slice(0, 10) : ''} onChange={(e) => onChange(e.target.value)} />
      break
    case 'datetime':
      control = <input {...common} type="datetime-local" className={box} value={value ?? ''} onChange={(e) => onChange(e.target.value)} />
      break
  }

  // Groups and dropdowns have no single input for a <label for> to point at.
  const plainLabel = ['checkboxes', 'segmented', 'select', 'multiselect'].includes(field.input)

  return (
    <div className="flex flex-col gap-1.5">
      {field.input === 'checkbox' ? null : plainLabel ? (
        <span id={`${id}-label`} className="text-sm text-text-1">
          {field.label} {field.required && <span className="text-destructive">*</span>}
        </span>
      ) : (
        <label htmlFor={id} className="text-sm text-text-1">
          {field.label} {field.required && <span className="text-destructive">*</span>}
        </label>
      )}
      {control}
      {field.help && (
        <p id={`${id}-help`} className="text-xs text-text-3">
          {field.help}
        </p>
      )}
      {error && (
        <p id={`${id}-error`} className="text-xs text-destructive">
          {error}
        </p>
      )}
    </div>
  )
}
