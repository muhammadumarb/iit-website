// Small building blocks for the loading, error and empty states used on every data page.
export const Spinner = ({ label = 'Loading…' }) => (
  <div role="status" className="flex items-center justify-center gap-3 py-16 text-[#647B7D]">
    <span className="h-6 w-6 animate-spin rounded-full border-2 border-brand/30 border-t-brand"></span>
    <span className="font-semibold">{label}</span>
  </div>
)

export const ErrorBox = ({ message, onRetry }) => (
  <div role="alert" className="rounded-2xl border border-red-200 bg-red-50 px-6 py-8 text-center">
    <p className="font-semibold text-red-700">{message}</p>
    {onRetry && (
      <button onClick={onRetry} className="mt-4 rounded-lg bg-red-600 px-5 py-2 text-sm font-bold text-white hover:bg-red-700">
        Try again
      </button>
    )}
  </div>
)

export const Empty = ({ title = 'Nothing here yet', text }) => (
  <div className="rounded-3xl border border-dashed border-deep/20 bg-white px-6 py-14 text-center">
    <p className="font-['Fraunces',serif] text-2xl font-semibold text-deep">{title}</p>
    {text && <p className="mt-2 text-[#647B7D]">{text}</p>}
  </div>
)

// Picks the right state for a useFetch result.
export const Async = ({ state, isEmpty, empty, children }) => {
  if (state.loading) return <Spinner />
  if (state.error) return <ErrorBox message={state.error} onRetry={state.reload} />
  if (isEmpty) return empty
  return children
}
