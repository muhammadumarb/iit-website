import React from 'react'
import { Link } from 'react-router-dom'
import { FaUsers, FaUserGraduate, FaBookOpen, FaClipboardList, FaHourglassHalf, FaCheckCircle, FaTimesCircle, FaEnvelope, FaHandHoldingHeart, FaCalendarAlt, FaMoneyBillWave, FaExclamationTriangle, FaCalendarCheck } from 'react-icons/fa'
import { useFetch } from '../../hooks/useFetch'
import { Async } from '../../components/ui/States'
import { Badge } from '../../components/ui/Form'
import { PageTitle, StatCard, formatDate, money } from '../../components/portal/ui'

const AdminOverview = () => {
  const state = useFetch('/api/admin/stats')
  const d = state.data?.data

  return (
    <>
      <PageTitle title="Admin dashboard" text="A quick look at everything happening at IIT." />
      <Async state={state}>
        {d && (
          <>
            <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
              <StatCard label="Registered users" value={d.users.total} icon={FaUsers} note={`${d.users.admins} admin`} />
              <StatCard label="Students" value={d.users.students} icon={FaUserGraduate} />
              <StatCard label="Courses" value={d.courses} icon={FaBookOpen} />
              <StatCard label="Events" value={d.events} icon={FaCalendarAlt} />
              <StatCard label="Applications" value={d.admissions.total} icon={FaClipboardList} />
              <StatCard label="Pending requests" value={d.admissions.pending} icon={FaHourglassHalf} tone="amber" />
              <StatCard label="Accepted" value={d.admissions.approved} icon={FaCheckCircle} />
              <StatCard label="Rejected" value={d.admissions.rejected} icon={FaTimesCircle} tone="red" />
              <StatCard label="Contact messages" value={d.contacts.total} icon={FaEnvelope} note={`${d.contacts.unread} unread`} tone={d.contacts.unread ? 'amber' : 'brand'} />
              <StatCard label="Event requests" value={d.eventRequests.pending} icon={FaCalendarCheck} tone={d.eventRequests.pending ? 'amber' : 'brand'} note="waiting for review" />
              <StatCard label="Unpaid fees" value={money(d.vouchers.unpaidAmount)} icon={FaMoneyBillWave} tone="amber" note={`${d.vouchers.unpaidCount} voucher(s)`} />
              <StatCard label="Overdue fees" value={money(d.vouchers.overdueAmount)} icon={FaExclamationTriangle} tone={d.vouchers.overdueCount ? 'red' : 'brand'} note={`${d.vouchers.overdueCount} voucher(s)`} />
              <StatCard label="Donations received" value={money(d.donations.paidAmount)} icon={FaHandHoldingHeart} note={`${d.donations.paidCount} paid · ${d.donations.pendingCount} pending · ${d.donations.failedCount} failed`} />
            </div>

            <div className="mt-8 rounded-2xl border border-deep/10 bg-white p-5 shadow-sm">
              <div className="mb-3 flex items-center justify-between">
                <h2 className="text-lg font-bold text-deep">Latest applications</h2>
                <Link to="/admin/admissions" className="text-sm font-bold text-brand hover:underline">View all</Link>
              </div>
              {d.recentAdmissions.length === 0 ? (
                <p className="py-6 text-center text-[#647B7D]">No applications yet.</p>
              ) : (
                <ul className="divide-y divide-deep/10">
                  {d.recentAdmissions.map((a) => (
                    <li key={a._id} className="flex flex-wrap items-center justify-between gap-2 py-3">
                      <div>
                        <p className="font-semibold text-deep">{a.fullName}</p>
                        <p className="text-sm text-[#647B7D]">{a.course?.title || 'Deleted course'} · {formatDate(a.createdAt)}</p>
                      </div>
                      <Badge value={a.admissionStatus} />
                    </li>
                  ))}
                </ul>
              )}
            </div>
          </>
        )}
      </Async>
    </>
  )
}

export default AdminOverview
