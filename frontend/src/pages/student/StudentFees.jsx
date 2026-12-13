import React from 'react'
import { Link } from 'react-router-dom'
import { FaMoneyBillWave, FaExclamationTriangle } from 'react-icons/fa'
import { useFetch } from '../../hooks/useFetch'
import { Async, Empty } from '../../components/ui/States'
import { Badge } from '../../components/ui/Form'
import { PageTitle, StatCard, formatDay, money, voucherState } from '../../components/portal/ui'

const methodName = { bank: 'bank', cash: 'cash', easypaisa: 'Easypaisa', other: 'other' }

const StudentFees = () => {
  const state = useFetch('/api/vouchers/mine')
  const vouchers = state.data?.data || []
  const summary = state.data?.summary

  return (
    <>
      <PageTitle title="Fees" text="Monthly vouchers are created after your course application is approved. Pay using the details on each voucher, send your receipt screenshot through WhatsApp, then wait for admin verification." />
      <Async state={state} isEmpty={vouchers.length === 0}
        empty={<Empty title="No fee vouchers yet" text="Your first monthly voucher will appear after your application is approved and its scheduled issue date arrives." />}>
        {summary && (
          <div className="mb-6 grid gap-4 sm:grid-cols-2">
            <StatCard label="Unpaid" value={money(summary.unpaidAmount)} icon={FaMoneyBillWave} tone="amber" note={`${summary.unpaidCount} voucher(s)`} />
            <StatCard label="Overdue" value={money(summary.overdueAmount)} icon={FaExclamationTriangle} tone={summary.overdueCount ? 'red' : 'brand'} note={`${summary.overdueCount} voucher(s)`} />
          </div>
        )}

        <ul className="space-y-4">
          {vouchers.map((v) => (
            <li key={v._id} className={`rounded-2xl border bg-white p-5 shadow-sm ${voucherState(v) === 'overdue' ? 'border-red-200' : 'border-deep/10'}`}>
              <div className="flex flex-wrap items-start justify-between gap-3">
                <div>
                  <p className="font-mono text-sm font-bold text-brand">{v.voucherNumber}</p>
                  <h3 className="mt-1 text-lg font-bold text-deep">{v.title}{v.courseCode && <span className="ml-2 text-sm font-medium text-[#647B7D]">({v.courseCode})</span>}</h3>
                  <p className="text-sm text-[#647B7D]">{v.kind === 'event' ? `Event fee · ${formatDay(v.periodStart)}` : `Month ${v.monthNumber} of ${v.totalMonths} · ${formatDay(v.periodStart)} to ${formatDay(v.periodEnd)}`}</p>
                </div>
                <div className="text-right">
                  <p className="font-['Fraunces',serif] text-2xl font-semibold text-deep">{money(v.amount)}</p>
                  <Badge value={voucherState(v)} />
                </div>
              </div>

              <div className="mt-4 flex flex-wrap items-center justify-between gap-3 border-t border-deep/10 pt-4">
                <p className="text-sm text-[#52666A]">
                  {v.status === 'paid'
                    ? `Verified on ${formatDay(v.paidAt?.slice(0, 10))}`
                    : v.paymentSubmissionStatus === 'submitted'
                      ? 'Receipt screenshot submitted · awaiting verification'
                      : v.paymentSubmissionStatus === 'needs_resubmission'
                        ? 'Receipt needs to be sent again'
                        : `Due on ${formatDay(v.dueDate)}`}
                </p>
                <Link to={`/student/fees/${v._id}`} className="rounded-lg bg-brand px-4 py-2 text-sm font-bold text-white hover:bg-[#207C68]">
                  {v.status === 'paid' ? 'View voucher' : 'View and print voucher'}
                </Link>
              </div>
            </li>
          ))}
        </ul>
      </Async>
    </>
  )
}

export default StudentFees
