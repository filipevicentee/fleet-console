type Option<T extends string> = { value: T; label: string }

// Apple-style segmented control: equal-width segments with a white "thumb" that slides to the selected one
export default function SegmentedControl<T extends string>({ options, value, onChange, label }: {
  options: Option<T>[]
  value: T
  onChange: (value: T) => void
  label?: string // accessible name for the group
}) {
  const index = Math.max(0, options.findIndex((o) => o.value === value))

  return (
    <div
      role="radiogroup"
      aria-label={label}
      className="relative grid h-8 rounded-lg border border-border bg-text-4 p-0.5 transition"
      style={{ gridTemplateColumns: `repeat(${options.length}, minmax(0, 1fr))` }}
    >
      <span
        aria-hidden
        className="absolute top-0.5 bottom-0.5 left-0.5 rounded-md bg-bg transition-transform duration-200 ease-out"
        style={{ width: `calc((100% - 4px) / ${options.length})`, transform: `translateX(${index * 100}%)` }}
      />
      {options.map((option) => {
        const selected = option.value === value
        return (
          <button
            key={option.value}
            type="button"
            role="radio"
            aria-checked={selected}
            onClick={() => onChange(option.value)}
            className={`relative z-10 cursor-pointer rounded-md px-3 text-sm whitespace-nowrap transition ${options.length > 2 ? 'max-sm:px-0 max-sm:text-[11px]' : ''} ${selected ? 'text-text-1' : 'text-text-3 hover:bg-hover'}`}
          >
            {option.label}
          </button>
        )
      })}
    </div>
  )
}
