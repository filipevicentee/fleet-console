import { useRef } from 'react'
import { FileText, Upload, X } from 'lucide-react'
import { formatBytes } from '../utils/format'

export default function FileInput({ id, file, accept, placeholder, disabled, onChange }: {
  id: string
  file: File | null
  accept?: string
  placeholder?: string
  disabled?: boolean
  onChange: (file: File | null) => void
}) {
  const input = useRef<HTMLInputElement>(null)

  return (
    <div className="flex items-center gap-3 rounded-lg border border-dashed border-border px-3 py-3">
      <FileText className="size-5 shrink-0 text-text-3" strokeWidth={1.5} />
      <div className="flex min-w-0 flex-1 flex-col">
        {file ? (
          <>
            <span className="truncate text-sm text-text-1">{file.name}</span>
            <span className="text-xs text-text-3">{formatBytes(file.size)}</span>
          </>
        ) : (
          <span className="text-sm text-text-3">{placeholder ?? 'No file chosen'}</span>
        )}
      </div>
      {file && !disabled && (
        <button type="button" onClick={() => onChange(null)} aria-label="Remove file" className="flex size-7 cursor-pointer items-center justify-center rounded-md text-text-3 transition hover:bg-hover hover:text-text-1">
          <X className="size-4" strokeWidth={1.5} />
        </button>
      )}
      <label className={`flex h-8 shrink-0 items-center gap-2 rounded-lg border border-border bg-bg px-3 text-sm text-text-3 transition focus-within:ring-2 focus-within:ring-active ${disabled ? 'cursor-not-allowed opacity-70' : 'cursor-pointer hover:bg-hover hover:text-text-1'}`}>
        <Upload className="size-4" strokeWidth={1.5} />
        {file ? 'Replace' : 'Choose file'}
        <input
          ref={input}
          id={id}
          type="file"
          accept={accept}
          disabled={disabled}
          className="sr-only"
          onChange={(e) => {
            const chosen = e.target.files?.[0]
            if (chosen) onChange(chosen)
            if (input.current) input.current.value = '' // lets the same file be chosen again after removing it
          }}
        />
      </label>
    </div>
  )
}
