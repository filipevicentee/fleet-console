import Spinner from './Spinner'

export default function PageLoading() {
  return (
    <div role="status" aria-label="Loading" className="flex h-full min-h-48 items-center justify-center text-text-3">
      <span className="opacity-60">
        <Spinner size={24} />
      </span>
    </div>
  )
}
