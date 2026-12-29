import { Fragment, useState, type ReactNode } from 'react'
import { useNavigate, useRouter } from '@tanstack/react-router'
import { Trash2 } from 'lucide-react'
import { FormError, type FieldDef, type FormValues } from '../utils/fields'
import { isoToLocalInput } from '../utils/format'
import { Button } from './Button'
import FormField from './FormField'
import { ConfirmDialog, ModalPresence } from './Modal'

export type GenericFormProps = {
  fields: FieldDef[]
  initial?: FormValues // an existing record (has an id) or starting values for a new one
  // Saves the checked, converted values of the shown fields. Throw a FormError to show what went wrong.
  onSave: (values: FormValues) => Promise<void>
  // A question to ask before saving these values, or null to save straight away.
  askBeforeSave?: (values: FormValues) => string | null
  onDelete?: () => Promise<void> // gives an existing record a Delete button
  fallbackURL?: string // where to go after creating or deleting; without it the form stays put
  title?: string
  deleteMessage?: string
  saveLabel?: string
  // Something of the page's own under the field of that name, given what the form holds at the moment.
  below?: Record<string, (values: FormValues) => ReactNode>
}

const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/

const isEmpty = (v: unknown) => v == null || (typeof v === 'string' && v.trim() === '') || (Array.isArray(v) && v.length === 0)

function initialValue(f: FieldDef, existing: unknown) {
  if (f.input === 'checkbox') return existing === true
  if (f.input === 'multiselect' || f.input === 'checkboxes') return Array.isArray(existing) ? existing : []
  if (f.input === 'datetime') return isoToLocalInput(existing as string | null)
  return existing ?? ''
}

function checkField(f: FieldDef, v: unknown): string | null {
  if (f.required && isEmpty(v)) return f.input === 'checkboxes' ? 'Pick at least one.' : 'This field is required.'
  if (isEmpty(v)) return null
  if (f.maxLength && typeof v === 'string' && v.length > f.maxLength) return `At most ${f.maxLength} characters.`
  if (f.input === 'email' && !EMAIL_RE.test(String(v))) return 'Not a valid email address.'
  if (f.input === 'number' && Number.isNaN(Number(v))) return 'Not a valid number.'
  return null
}

function convert(f: FieldDef, v: unknown): unknown {
  switch (f.input) {
    case 'number':
      return v === '' ? null : Number(v)
    case 'date':
    case 'datetime': // the local time typed in the browser, saved as UTC
      return v ? new Date(v as string).toISOString() : null
    case 'select':
      return v === '' ? null : v // an empty choice is "none", not an empty string
    default:
      return v
  }
}

export default function GenericFormPage({
  fields, initial = {}, onSave, askBeforeSave, onDelete, fallbackURL, title, saveLabel = 'Save', below,
  deleteMessage = 'Are you sure you want to delete this? This cannot be undone.',
}: GenericFormProps) {
  const navigate = useNavigate()
  const router = useRouter()
  const isNew = initial.id == null
  const [values, setValues] = useState<FormValues>(() => Object.fromEntries(fields.map((f) => [f.name, initialValue(f, initial[f.name])])))
  const [saving, setSaving] = useState(false)
  const [saved, setSaved] = useState(false)
  const [deleting, setDeleting] = useState(false)
  const [confirmOpen, setConfirmOpen] = useState(false)
  const [question, setQuestion] = useState<string | null>(null)
  const [error, setError] = useState<string | null>(null)
  const [fieldErrors, setFieldErrors] = useState<Record<string, string>>({})

  const shown = (f: FieldDef) => !f.showIf || f.showIf(values)

  const handleChange = (name: string, val: unknown) => {
    setValues((prev) => ({ ...prev, [name]: val }))
    setFieldErrors(({ [name]: _gone, ...rest }) => rest) // eslint-disable-line @typescript-eslint/no-unused-vars
    setSaved(false)
  }

  const showError = (err: unknown) => {
    if (err instanceof FormError) {
      setFieldErrors(err.fields)
      setError(err.message)
    } else {
      setError(err instanceof Error ? err.message : 'Could not save.')
    }
  }

  const handleSubmit = async (asked = false) => {
    setError(null)
    const active = fields.filter(shown)

    const problems: Record<string, string> = {}
    for (const f of active) {
      const problem = checkField(f, values[f.name])
      if (problem) problems[f.name] = problem
    }
    setFieldErrors(problems)
    if (Object.keys(problems).length) {
      setError('Check the fields marked in red.')
      return
    }

    const converted = Object.fromEntries(active.map((f) => [f.name, convert(f, values[f.name])]))
    const ask = asked ? null : askBeforeSave?.(converted)
    if (ask) {
      setQuestion(ask)
      return
    }

    setSaving(true)
    try {
      await onSave(converted)
      setSaved(true)
      if (isNew && fallbackURL) await navigate({ to: fallbackURL, replace: true })
      await router.invalidate()
    } catch (err) {
      showError(err)
    } finally {
      setSaving(false)
    }
  }

  const handleDelete = async () => {
    if (!onDelete) return
    setDeleting(true)
    setError(null)
    try {
      await onDelete()
      if (fallbackURL) await navigate({ to: fallbackURL, replace: true })
      await router.invalidate()
    } catch (err) {
      showError(err)
      setDeleting(false)
      setConfirmOpen(false)
    }
  }

  return (
    <form
      noValidate
      onSubmit={(e) => {
        e.preventDefault()
        handleSubmit()
      }}
      className="w-full rounded-2xl border border-border bg-bg p-6"
    >
      {title && <h2 className="mb-4 text-lg text-text-1">{title}</h2>}

      <div className="flex flex-col gap-5">
        {fields
          .filter((f) => !f.hidden && shown(f))
          .map((f) => (
            <Fragment key={f.name}>
              <FormField field={f} value={values[f.name]} onChange={(v) => handleChange(f.name, v)} disabled={saving || deleting} error={fieldErrors[f.name]} />
              {below?.[f.name]?.(values)}
            </Fragment>
          ))}
      </div>

      {error && (
        <p role="alert" className="mt-4 text-sm text-destructive">
          {error}
        </p>
      )}

      <div className="mt-6 flex justify-end gap-4">
        {!isNew && onDelete && (
          <Button variant="red" icon={<Trash2 />} onClick={() => setConfirmOpen(true)} disabled={saving || deleting}>
            Delete
          </Button>
        )}
        <Button type="submit" disabled={saving} isLoading={saving} isDone={saved}>
          {saveLabel}
        </Button>
      </div>

      <ConfirmDialog
        open={confirmOpen}
        title="Delete this?"
        description={deleteMessage}
        loading={deleting}
        onConfirm={handleDelete}
        onClose={() => !deleting && setConfirmOpen(false)}
      />
      <ModalPresence>
        {question && (
          <ConfirmDialog
            open
            title="Save these changes?"
            description={question}
            confirmLabel={saveLabel}
            onConfirm={() => {
              setQuestion(null)
              handleSubmit(true)
            }}
            onClose={() => setQuestion(null)}
          />
        )}
      </ModalPresence>
    </form>
  )
}
