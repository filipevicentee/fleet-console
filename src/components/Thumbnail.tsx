import { Image as ImageIcon } from 'lucide-react'

export default function Thumbnail({ src, alt = '', className = 'size-10 rounded-md border border-border' }: {
  src?: string | null
  alt?: string
  className?: string
}) {
  return (
    <div className={`flex shrink-0 items-center justify-center overflow-hidden bg-hover ${className}`}>
      {src ? <img src={src} alt={alt} className="size-full object-cover" /> : <ImageIcon className="size-1/2 max-h-5 max-w-5 text-text-3" />}
    </div>
  )
}
