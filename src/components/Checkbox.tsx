import { useEffect, useRef } from 'react'
import { Check, Minus } from 'lucide-react'

export default function Checkbox({ checked, indeterminate = false, onChange, label, disabled = false }: {
  checked: boolean
  indeterminate?: boolean
  onChange: (checked: boolean) => void
  label: string
  disabled?: boolean
}) {
  const ref = useRef<HTMLInputElement>(null)
  useEffect(() => {
    if (ref.current) ref.current.indeterminate = indeterminate
  }, [indeterminate])

  const on = checked || indeterminate
  return (
    <span className="relative inline-flex size-4 shrink-0">
      <input
        ref={ref}
        type="checkbox"
        aria-label={label}
        checked={checked}
        disabled={disabled}
        onChange={(e) => onChange(e.target.checked)}
        onClick={(e) => e.stopPropagation()}
        className={`peer size-4 cursor-pointer appearance-none rounded-[4px] border transition focus-visible:ring-2 focus-visible:ring-active focus-visible:outline-none disabled:cursor-not-allowed disabled:opacity-50 ${on ? 'border-accent bg-accent' : 'border-border bg-bg hover:border-text-3'}`}
      />
      {on && (
        <span className="pointer-events-none absolute inset-0 flex items-center justify-center text-white">
          {indeterminate ? <Minus className="size-3" strokeWidth={3} /> : <Check className="size-3" strokeWidth={3} />}
        </span>
      )}
    </span>
  )
}
