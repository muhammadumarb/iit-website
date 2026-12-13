import { useEffect } from 'react'

export const inputClass = (hasError) =>
  `w-full rounded-lg border bg-white px-4 py-3 text-deep focus:outline-none focus:ring-2 ${
    hasError ? 'border-red-400 focus:border-red-500 focus:ring-red-200' : 'border-deep/20 focus:border-brand focus:ring-brand/30'
  }`

// Label + input + error text, so every form looks and behaves the same.
export const Field = ({ label, error, children, className = '', hint }) => (
  <div className={className}>
    <label className="mb-1.5 block text-sm font-semibold text-deep">{label}</label>
    {children}
    {hint && !error && <p className="mt-1 text-xs text-[#647B7D]">{hint}</p>}
    {error && <p role="alert" className="mt-1 text-sm text-red-600">{error}</p>}
  </div>
)

export const Button = ({ loading, children, variant = 'primary', className = '', ...props }) => {
  const styles = {
    primary: 'bg-brand text-white hover:bg-[#207C68]',
    dark: 'bg-deep text-white hover:bg-brand',
    outline: 'border-2 border-brand text-brand hover:bg-brand hover:text-white',
    danger: 'bg-red-600 text-white hover:bg-red-700',
    ghost: 'border border-deep/20 text-deep hover:border-deep',
  }
  return (
    <button
      {...props}
      disabled={loading || props.disabled}
      className={`inline-flex items-center justify-center gap-2 rounded-lg px-5 py-2.5 text-sm font-bold transition disabled:cursor-not-allowed disabled:opacity-60 ${styles[variant]} ${className}`}
    >
      {loading && <span className="h-4 w-4 animate-spin rounded-full border-2 border-white/40 border-t-white"></span>}
      {children}
    </button>
  )
}

export const Modal = ({ title, onClose, children, wide }) => {
  useEffect(() => {
    const onKey = (e) => e.key === 'Escape' && onClose()
    document.addEventListener('keydown', onKey)
    return () => document.removeEventListener('keydown', onKey)
  }, [onClose])

  return (
    <div className="fixed inset-0 z-[60] flex items-start justify-center overflow-y-auto bg-black/50 p-4" onMouseDown={(e) => e.target === e.currentTarget && onClose()}>
      <div role="dialog" aria-modal="true" aria-label={title} className={`my-8 w-full rounded-2xl bg-white p-6 shadow-2xl ${wide === 'xl' ? 'max-w-6xl' : wide ? 'max-w-2xl' : 'max-w-lg'}`}>
        <div className="mb-5 flex items-center justify-between gap-4">
          <h3 className="text-xl font-bold text-deep">{title}</h3>
          <button onClick={onClose} aria-label="Close" className="grid h-9 w-9 place-items-center rounded-full text-2xl text-[#647B7D] hover:bg-cloud">×</button>
        </div>
        {children}
      </div>
    </div>
  )
}

const badgeColors = {
  pending: 'bg-amber-100 text-amber-800', new: 'bg-amber-100 text-amber-800',
  approved: 'bg-emerald-100 text-emerald-800', paid: 'bg-emerald-100 text-emerald-800', resolved: 'bg-emerald-100 text-emerald-800',
  rejected: 'bg-red-100 text-red-700', failed: 'bg-red-100 text-red-700',
  read: 'bg-sky-100 text-sky-800', admin: 'bg-purple-100 text-purple-800', user: 'bg-slate-100 text-slate-700',
  active: 'bg-emerald-100 text-emerald-800', disabled: 'bg-slate-200 text-slate-600',
  overdue: 'bg-red-100 text-red-700', unpaid: 'bg-amber-100 text-amber-800', cancelled: 'bg-slate-200 text-slate-600',
}
export const Badge = ({ value }) => (
  <span className={`inline-block rounded-full px-3 py-1 text-xs font-bold capitalize ${badgeColors[value] || 'bg-slate-100 text-slate-700'}`}>{value}</span>
)

export const Pagination = ({ page, totalPages, onChange }) =>
  totalPages > 1 && (
    <div className="mt-5 flex items-center justify-center gap-3">
      <Button variant="ghost" disabled={page <= 1} onClick={() => onChange(page - 1)}>Previous</Button>
      <span className="text-sm font-semibold text-[#647B7D]">Page {page} of {totalPages}</span>
      <Button variant="ghost" disabled={page >= totalPages} onClick={() => onChange(page + 1)}>Next</Button>
    </div>
  )
