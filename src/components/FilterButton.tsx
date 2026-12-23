import { useId, useRef, useState } from 'react'
import { Check, Plus, SlidersHorizontal, X } from 'lucide-react'
import type { FilterField, Filters } from '../utils/filters'
import { Button } from './Button'
import Modal, { ModalPresence, ModalTitle } from './Modal'

type Props = { fields: FilterField[]; filters: Filters; onChange: (next: Filters) => void }

const countOf = (fields: FilterField[], filters: Filters) => fields.reduce((n, f) => n + (filters[f.id]?.length ?? 0), 0)

// The filter button of a list and the window it opens.
export default function FilterButton({ fields, filters, onChange }: Props) {
  const [open, setOpen] = useState(false)
  const buttonRef = useRef<HTMLButtonElement>(null)
  const count = countOf(fields, filters)
  const close = () => {
    setOpen(false)
    buttonRef.current?.focus()
  }

  return (
    <>
      <button
        ref={buttonRef}
        type="button"
        aria-label={count ? `Filters, ${count} set` : 'Filters'}
        title="Filters"
        aria-haspopup="dialog"
        onClick={() => setOpen(true)}
        className={`flex h-8 min-w-8 shrink-0 cursor-pointer items-center justify-center gap-1.5 rounded-lg border bg-bg text-sm transition hover:bg-hover ${count ? 'border-accent px-2 text-accent' : 'border-border text-text-3 hover:text-text-1'}`}
      >
        <SlidersHorizontal className="size-4" strokeWidth={1.5} />
        {count > 0 && <span>{count}</span>}
      </button>
      <ModalPresence>
        {open && (
          <FilterDialog
            fields={fields}
            filters={filters}
            onClose={close}
            onApply={(next) => {
              onChange(next)
              close()
            }}
          />
        )}
      </ModalPresence>
    </>
  )
}

// Every field with all its values. Nothing changes on the list until Apply.
function FilterDialog({ fields, filters, onApply, onClose }: { fields: FilterField[]; filters: Filters; onApply: (next: Filters) => void; onClose: () => void }) {
  const [draft, setDraft] = useState(filters)
  const [typed, setTyped] = useState<Record<string, string>>({}) // in a text field, not added yet
  const count = countOf(fields, draft)

  const set = (id: string, values: string[]) => setDraft((d) => ({ ...d, [id]: values }))
  const withTyped = (id: string) => {
    const text = typed[id]?.trim()
    const values = draft[id] ?? []
    return text && !values.includes(text) ? [...values, text] : values
  }
  const add = (id: string) => {
    set(id, withTyped(id))
    setTyped((t) => ({ ...t, [id]: '' }))
  }
  // Text still in its box counts too: Add is easily forgotten.
  const apply = () => onApply(Object.fromEntries(fields.map((f) => [f.id, withTyped(f.id)] as const).filter(([, values]) => values.length)))

  return (
    <Modal open wide onClose={onClose}>
      <ModalTitle>Filters</ModalTitle>
      <div className="-mx-6 mt-5 flex max-h-[calc(100dvh-13rem)] flex-col gap-5 overflow-y-auto px-6">
        {fields.map((f, i) => (
          <Field
            key={f.id}
            field={f}
            autoFocus={i === 0}
            picked={draft[f.id] ?? []}
            onPick={(values) => set(f.id, values)}
            typed={typed[f.id] ?? ''}
            onType={(text) => setTyped((t) => ({ ...t, [f.id]: text }))}
            onAdd={() => add(f.id)}
          />
        ))}
      </div>
      <div className="mt-6 flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-3 text-sm whitespace-nowrap text-text-3">
          {count} {count === 1 ? 'filter' : 'filters'} selected
          {count > 0 && (
            <button type="button" onClick={() => setDraft({})} className="cursor-pointer text-text-2 underline-offset-2 transition hover:text-text-1 hover:underline">
              Clear all
            </button>
          )}
        </div>
        <div className="ml-auto flex gap-3">
          <Button variant="outlined" size="sm" onClick={onClose}>Cancel</Button>
          <Button size="sm" onClick={apply}>Apply</Button>
        </div>
      </div>
    </Modal>
  )
}

type FieldProps = {
  field: FilterField
  autoFocus: boolean
  picked: string[]
  onPick: (values: string[]) => void
  typed: string
  onType: (text: string) => void
  onAdd: () => void
}

function Field({ field, autoFocus, picked, onPick, typed, onType, onAdd }: FieldProps) {
  const labelId = useId()
  const inputRef = useRef<HTMLInputElement>(null)
  const { options = [], single, text } = field
  // What was typed, and what the address holds but the list no longer offers (a deleted group).
  const own = picked.filter((v) => !options.some((o) => o.value === v))
  const toggle = (value: string) => onPick(picked.includes(value) ? picked.filter((v) => v !== value) : single ? [value] : [...picked, value])

  return (
    <div role="group" aria-labelledby={labelId} className="flex flex-col gap-2">
      <span id={labelId} className="text-sm text-text-1">{field.label}</span>
      {text && (
        <form
          className="flex gap-2"
          onSubmit={(e) => {
            e.preventDefault()
            onAdd()
            inputRef.current?.focus()
          }}
        >
          <input
            ref={inputRef}
            autoFocus={autoFocus}
            aria-labelledby={labelId}
            placeholder={field.placeholder}
            value={typed}
            onChange={(e) => onType(e.target.value)}
            className="h-8 min-w-0 flex-1 rounded-lg border border-border bg-bg px-3 text-sm text-text-1 outline-none transition placeholder:text-text-3 focus:border-accent focus:ring-2 focus:ring-active"
          />
          <Button type="submit" size="sm" icon={<Plus />}>Add</Button>
        </form>
      )}
      {(!text || options.length > 0 || own.length > 0) && (
        <div className="flex flex-wrap gap-2">
          {!text && <Pill label="Any" quiet on={!picked.length} onClick={() => onPick([])} />}
          {options.map((o) => <Pill key={o.value} label={o.label} on={picked.includes(o.value)} onClick={() => toggle(o.value)} />)}
          {own.map((v) => (
            <span key={v} className="flex h-8 max-w-full items-center rounded-full border border-accent bg-active pl-3 text-sm text-accent">
              <span className="truncate" title={v}>{v}</span>
              <button type="button" aria-label={`Remove ${v}`} onClick={() => onPick(picked.filter((x) => x !== v))} className="flex size-8 shrink-0 cursor-pointer items-center justify-center transition hover:text-text-1">
                <X className="size-3.5" strokeWidth={2} />
              </button>
            </span>
          ))}
        </div>
      )}
    </div>
  )
}

// Picking a value makes room for the check inside the pill, so that nothing around it moves. `quiet`: picked,
// but not a filter ("Any").
function Pill({ label, on, quiet, onClick }: { label: string; on: boolean; quiet?: boolean; onClick: () => void }) {
  return (
    <button
      type="button"
      aria-pressed={on}
      onClick={onClick}
      className={`relative h-8 max-w-full cursor-pointer truncate rounded-full border text-sm transition-colors ${on ? `border-accent pr-4 pl-6 text-accent ${quiet ? '' : 'bg-active'}` : 'border-border px-5 text-text-2 hover:bg-hover hover:text-text-1'}`}
      title={label}
    >
      {on && <Check className="absolute top-1/2 left-2 size-3 -translate-y-1/2" strokeWidth={2.5} />}
      {label}
    </button>
  )
}
