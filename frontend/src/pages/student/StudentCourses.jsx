import React from 'react'
import { Link } from 'react-router-dom'
import { useFetch } from '../../hooks/useFetch'
import { getIcon } from '../../lib/icons'
import { Async, Empty } from '../../components/ui/States'
import { PageTitle, formatDate } from '../../components/portal/ui'

// Only courses the student is enrolled in are shown here, that is, courses an admin accepted them for.
const StudentCourses = () => {
  const state = useFetch('/api/student/dashboard')
  const enrollments = state.data?.data.enrollments || []

  return (
    <>
      <PageTitle title="My courses" text="The courses you are enrolled in." />
      <Async
        state={state}
        isEmpty={enrollments.length === 0}
        empty={
          <Empty
            title="You are not enrolled in a course yet"
            text="Apply for a course. It appears here as soon as an admin accepts your application."
          />
        }
      >
        <div className="space-y-5">
          {enrollments.map(({ _id, course, lessons, enrolledAt }) => {
            const Icon = getIcon(course.icon)
            return (
              <article key={_id} className="rounded-2xl border border-deep/10 bg-white p-5 shadow-sm">
                <div className="flex items-start gap-4">
                  <span className="grid h-12 w-12 shrink-0 place-items-center rounded-xl bg-mint text-xl text-brand"><Icon /></span>
                  <div className="min-w-0 flex-1">
                    <h3 className="text-lg font-bold text-deep">{course.title}</h3>
                    <p className="text-sm text-[#647B7D]">{course.level} · {course.duration} · Enrolled {formatDate(enrolledAt)}</p>
                    <p className="mt-2 text-sm text-[#52666A]">{course.description}</p>
                  </div>
                </div>

                {lessons.length > 0 && (
                  <div className="mt-4 border-t border-deep/10 pt-4">
                    <h4 className="mb-2 text-sm font-bold text-deep">Course outline</h4>
                    <ol className="grid gap-1.5 text-sm text-[#52666A] sm:grid-cols-2">
                      {lessons.map((lesson, i) => (
                        <li key={lesson._id} className="flex gap-2"><span className="font-semibold text-brand">{i + 1}.</span> {lesson.title}</li>
                      ))}
                    </ol>
                  </div>
                )}
              </article>
            )
          })}
        </div>
        <p className="mt-6 text-sm text-[#647B7D]">Looking for another course? <Link to="/courses" className="font-bold text-brand underline">Browse all courses</Link>.</p>
      </Async>
    </>
  )
}

export default StudentCourses
