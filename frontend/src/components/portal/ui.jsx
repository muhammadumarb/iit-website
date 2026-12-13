import React from 'react'

export const PageTitle = ({ title, text, action }) => (
  <div className="mb-6 flex flex-wrap items-end justify-between gap-3">
    <div>
      <h1 className="font-['Fraunces',serif] text-3xl font-semibold text-deep">{title}</h1>
      {text && <p className="mt-1 text-[#52666A]">{text}</p>}
    </div>
    {action}
  </div>
)

export const StatCard = ({ label, value, icon: Icon, note, tone = 'brand' }) => (
  <div className="rounded-2xl border border-deep/10 bg-white p-5 shadow-sm">
    <div className="flex items-center justify-between">
      <p className="text-sm font-semibold text-[#647B7D]">{label}</p>
      {Icon && <span className={`grid h-10 w-10 place-items-center rounded-xl ${tone === 'amber' ? 'bg-amber-100 text-amber-700' : tone === 'red' ? 'bg-red-100 text-red-600' : 'bg-mint text-brand'}`}><Icon /></span>}
    </div>
    <p className="mt-2 font-['Fraunces',serif] text-3xl font-semibold text-deep">{value}</p>
    {note && <p className="mt-1 text-xs text-[#647B7D]">{note}</p>}
  </div>
)

// Table that scrolls sideways on small screens instead of breaking the layout.
export const Table = ({ columns, rows, rowKey = (r) => r._id }) => (
  <div className="overflow-x-auto rounded-2xl border border-deep/10 bg-white shadow-sm">
    <table className="w-full min-w-[640px] text-left text-sm">
      <thead className="border-b border-deep/10 bg-cloud text-xs uppercase tracking-wide text-[#647B7D]">
        <tr>{columns.map((c) => <th key={c.header} className="px-4 py-3 font-bold">{c.header}</th>)}</tr>
      </thead>
      <tbody className="divide-y divide-deep/5">
        {rows.map((row) => (
          <tr key={rowKey(row)} className="align-middle hover:bg-cloud/60">
            {columns.map((c) => <td key={c.header} className="px-4 py-3 text-deep">{c.render(row)}</td>)}
          </tr>
        ))}
      </tbody>
    </table>
  </div>
)

export const formatDate = (value) =>
  value ? new Date(value).toLocaleDateString('en-GB', { day: 'numeric', month: 'short', year: 'numeric' }) : '—'

// For dates stored as "YYYY-MM-DD" text (voucher dates). Formatting in UTC keeps the day exactly as written.
export const formatDay = (value) =>
  value ? new Date(`${value}T00:00:00Z`).toLocaleDateString('en-GB', { day: 'numeric', month: 'short', year: 'numeric', timeZone: 'UTC' }) : '—'

// What to show for a voucher: an unpaid voucher past its due date is "overdue"
export const voucherState = (voucher) => (voucher.status === 'unpaid' && voucher.isOverdue ? 'overdue' : voucher.status)

export const money = (n) => `Rs. ${Number(n || 0).toLocaleString()}`

export const Tabs = ({ value, onChange, options }) => (
  <div role="tablist" className="mb-5 flex flex-wrap gap-2">
    {options.map(({ key, label }) => (
      <button
        key={key}
        role="tab"
        aria-selected={value === key}
        onClick={() => onChange(key)}
        className={`rounded-full border px-4 py-2 text-sm font-bold transition ${value === key ? 'border-deep bg-deep text-white' : 'border-deep/15 bg-white text-deep hover:border-brand'}`}
      >
        {label}
      </button>
    ))}
  </div>
)
