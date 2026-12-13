import React from 'react'
import { Link } from 'react-router-dom'
import { useFetch } from '../../hooks/useFetch'
import { Async, Empty } from '../../components/ui/States'
import { Badge } from '../../components/ui/Form'
import { PageTitle, formatDate, formatDay } from '../../components/portal/ui'

const messages = {
  pending: 'Your application is waiting for admin review. A fee voucher will become available only after approval.',
  approved: 'Congratulations! Your application was approved. Monthly fee vouchers will appear as each installment reaches its scheduled issue date.',
  rejected: 'Your application was not accepted this time. Please contact the admissions office if you need clarification.',
}

const StudentApplications = () => {
  const state = useFetch('/api/addmission/mine')
  const rows = state.data?.data || []

  return (
    <>
      <PageTitle title="My applications" text="Track the status of your admission requests." action={<Link to="/admission" className="rounded-lg bg-brand px-5 py-2.5 text-sm font-bold text-white hover:bg-[#207C68]">New application</Link>} />
      <Async state={state} isEmpty={rows.length === 0} empty={<Empty title="No applications yet" text="Apply for a course to see its status here." />}>
        <ul className="space-y-4">
          {rows.map((a) => (
            <li key={a._id} className="rounded-2xl border border-deep/10 bg-white p-5 shadow-sm">
              <div className="flex flex-wrap items-center justify-between gap-3">
                <div>
                  <h3 className="text-lg font-bold text-deep">{a.course?.title || 'Course removed'}</h3>
                  <p className="text-sm text-[#647B7D]">{a.classMode} · {a.branch} · Applied {formatDate(a.createdAt)}</p>
                </div>
                <div className="flex items-center gap-2"><span className="text-xs text-[#647B7D]">Application</span><Badge value={a.admissionStatus} /></div>
              </div>
              <p className="mt-3 text-sm text-[#52666A]">{messages[a.admissionStatus]}</p>
              {a.admissionStatus === 'approved' && a.voucher && (
                <div className="mt-4 flex flex-col gap-3 rounded-xl border border-emerald-200 bg-emerald-50 p-4 sm:flex-row sm:items-center sm:justify-between">
                  <div className="text-sm text-emerald-950">
                    <p className="font-bold">First monthly voucher is ready</p>
                    <p>{a.voucher.voucherNumber} · Rs. {Number(a.voucher.amount).toLocaleString('en-PK')} · Due {formatDay(a.voucher.dueDate)}</p>
                  </div>
                  <Link to={`/student/fees/${a.voucher._id}`} className="inline-flex min-h-11 items-center justify-center rounded-lg bg-brand px-4 py-2 text-sm font-bold text-white hover:bg-[#207C68]">View voucher</Link>
                </div>
              )}
              {a.admissionStatus === 'approved' && !a.voucher && <p className="mt-3 rounded-lg bg-cloud p-3 text-sm text-deep">Your admission is approved. Your first installment voucher will appear when its scheduled issue date arrives.</p>}
              {a.reviewNote && <p className="mt-2 rounded-lg bg-cloud p-3 text-sm text-deep"><b>Note from the admissions team:</b> {a.reviewNote}</p>}
            </li>
          ))}
        </ul>
      </Async>
    </>
  )
}

export default StudentApplications
