import React, { useEffect, useRef } from 'react'
import { Link, useLocation } from 'react-router-dom'
import { useFetch } from '../../hooks/useFetch'
import { formatDay, money } from '../../components/portal/ui'

// The reminder at the top of every student page when a fee voucher is waiting.
const FeeAlert = () => {
  const { pathname } = useLocation()
  const state = useFetch('/api/vouchers/mine')

  // look again whenever the student moves to another page, so the banner goes away after a payment is recorded
  const first = useRef(true)
  useEffect(() => {
    if (first.current) { first.current = false; return }
    state.reload()
  }, [pathname]) // eslint-disable-line react-hooks/exhaustive-deps

  const summary = state.data?.summary
  if (!summary || summary.unpaidCount === 0) return null

  const unpaid = state.data.data.filter((v) => v.status === 'unpaid')
  const nextDue = unpaid.map((v) => v.dueDate).sort()[0]
  const overdue = summary.overdueCount > 0
  const awaiting = summary.awaitingVerificationCount || 0
  const allAwaiting = !overdue && awaiting === summary.unpaidCount && awaiting > 0
  const s = (n) => (n === 1 ? '' : 's')

  return (
    <div
      role={overdue ? 'alert' : 'status'}
      className={`no-print mb-6 flex flex-wrap items-center justify-between gap-3 rounded-2xl border px-5 py-4 ${
        overdue ? 'border-red-200 bg-red-50 text-red-800' : allAwaiting ? 'border-sky-200 bg-sky-50 text-sky-900' : 'border-amber-200 bg-amber-50 text-amber-900'
      }`}
    >
      <p className="font-semibold">
        {overdue
          ? `You have ${summary.overdueCount} overdue fee voucher${s(summary.overdueCount)} (${money(summary.overdueAmount)}). Please pay as soon as possible.`
          : allAwaiting
            ? `Your ${awaiting} payment screenshot${s(awaiting)} ${awaiting === 1 ? 'is' : 'are'} submitted and awaiting verification by the IIT accounts team.`
            : `You have ${summary.unpaidCount} unpaid fee voucher${s(summary.unpaidCount)} (${money(summary.unpaidAmount)}). Next due date: ${formatDay(nextDue)}.`}
      </p>
      <Link to="/student/fees" className={`rounded-lg px-4 py-2 text-sm font-bold text-white ${overdue ? 'bg-red-600 hover:bg-red-700' : allAwaiting ? 'bg-sky-700 hover:bg-sky-800' : 'bg-amber-600 hover:bg-amber-700'}`}>
        View vouchers
      </Link>
    </div>
  )
}

export default FeeAlert
