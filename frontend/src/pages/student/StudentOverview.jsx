import React from 'react'
import { Link } from 'react-router-dom'
import { FaBookOpen, FaClipboardList, FaCalendarCheck } from 'react-icons/fa'
import { useFetch } from '../../hooks/useFetch'
import { Async } from '../../components/ui/States'
import { Badge } from '../../components/ui/Form'
import { PageTitle, StatCard, formatDate } from '../../components/portal/ui'

const StudentOverview = () => {
  const state = useFetch('/api/student/dashboard')
  const d = state.data?.data

  return (
    <>
      <PageTitle title={d ? `Hello, ${d.profile.name.split(' ')[0]}` : 'My dashboard'} text="Your courses, events and application status." />
      <Async state={state}>
        {d && (
          <>
            <div className="grid gap-4 sm:grid-cols-3">
              <StatCard label="Enrolled courses" value={d.stats.enrolledCourses} icon={FaBookOpen} />
              <StatCard label="Applications" value={d.stats.applications} icon={FaClipboardList} />
              <StatCard label="Events joined" value={d.stats.registeredEvents} icon={FaCalendarCheck} />
            </div>

            <div className="mt-8 grid gap-6 xl:grid-cols-2">
              <section className="rounded-2xl border border-deep/10 bg-white p-5 shadow-sm">
                <div className="mb-3 flex items-center justify-between">
                  <h2 className="text-lg font-bold text-deep">My courses</h2>
                  <Link to="/student/courses" className="text-sm font-bold text-brand hover:underline">Open</Link>
                </div>
                {d.enrollments.length === 0 ? (
                  <p className="py-6 text-center text-[#647B7D]">
                    No course yet. A course appears here after an admin accepts your application. <Link to="/admission" className="font-bold text-brand underline">Apply now</Link>.
                  </p>
                ) : (
                  <ul className="divide-y divide-deep/10">
                    {d.enrollments.map((e) => (
                      <li key={e._id} className="py-3">
                        <p className="font-semibold text-deep">{e.course.title}</p>
                        <p className="text-sm text-[#647B7D]">{e.course.level} · {e.course.duration}</p>
                      </li>
                    ))}
                  </ul>
                )}
              </section>

              <section className="rounded-2xl border border-deep/10 bg-white p-5 shadow-sm">
                <div className="mb-3 flex items-center justify-between">
                  <h2 className="text-lg font-bold text-deep">Application status</h2>
                  <Link to="/student/applications" className="text-sm font-bold text-brand hover:underline">Details</Link>
                </div>
                {d.applications.length === 0 ? (
                  <p className="py-6 text-center text-[#647B7D]">No applications yet. <Link to="/admission" className="font-bold text-brand underline">Apply for a course</Link>.</p>
                ) : (
                  <ul className="divide-y divide-deep/10">
                    {d.applications.slice(0, 4).map((a) => (
                      <li key={a._id} className="flex items-center justify-between gap-3 py-3">
                        <div>
                          <p className="font-semibold text-deep">{a.course?.title || 'Course removed'}</p>
                          <p className="text-xs text-[#647B7D]">Applied {formatDate(a.createdAt)}</p>
                        </div>
                        <Badge value={a.admissionStatus} />
                      </li>
                    ))}
                  </ul>
                )}
              </section>
            </div>
          </>
        )}
      </Async>
    </>
  )
}

export default StudentOverview
