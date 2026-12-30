import { Check } from 'lucide-react'

// A value to pick, one of several side by side.
// Picking a value makes room for the check inside the pill, so that nothing around it moves. `quiet`: picked,
// but not a filter ("Any").
export default function Pill({ label, on, quiet, onClick }: { label: string; on: boolean; quiet?: boolean; onClick: () => void }) {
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
