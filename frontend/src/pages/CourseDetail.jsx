import React from 'react'
import { Link, useParams } from 'react-router-dom'
import { FaClock, FaSignal, FaCheckCircle } from 'react-icons/fa'
import { useFetch } from '../hooks/useFetch'
import { getIcon } from '../lib/icons'
import { assetUrl } from '../lib/api'
import { Spinner, ErrorBox } from '../components/ui/States'

const CourseDetail = () => {
  const { id } = useParams()
  const state = useFetch(`/api/course/${id}`)
  const course = state.data?.data

  if (state.loading) return <div className="bg-cloud py-24"><Spinner label="Loading course…" /></div>
  if (state.error) {
    return (
      <div className="bg-cloud px-4 py-24">
        <div className="mx-auto max-w-xl">
          <ErrorBox message={state.error === 'Course not found' || state.error === 'Invalid ID' ? 'This course could not be found.' : state.error} onRetry={state.reload} />
          <p className="mt-6 text-center"><Link to="/courses" className="font-bold text-brand underline">Back to all courses</Link></p>
        </div>
      </div>
    )
  }

  const Icon = getIcon(course.icon)

  return (
    <section className="bg-cloud">
      <div className="mx-auto max-w-5xl px-4 py-14 sm:px-6 md:py-20">
        <Link to="/courses" className="text-sm font-bold text-brand hover:underline">← All courses</Link>

        <div className="mt-5 overflow-hidden rounded-3xl border border-deep/10 bg-white shadow-xl shadow-deep/5">
          <div className="relative grid h-56 place-items-center overflow-hidden bg-gradient-to-br from-[#183D43] to-[#269079]">
            {course.image
              ? <img src={assetUrl(course.image)} alt={course.title} className="absolute inset-0 h-full w-full object-cover" />
              : <Icon className="text-7xl text-white drop-shadow-lg" />}
            {course.newBadge && <span className="absolute left-4 top-4 rounded-full bg-[#F2C14E] px-3 py-1 text-xs font-extrabold tracking-wider text-deep">NEW</span>}
          </div>

          <div className="p-6 sm:p-10">
            <h1 className="font-['Fraunces',serif] text-[clamp(2rem,4vw,3rem)] font-semibold leading-tight text-deep">{course.title}</h1>
            <div className="mt-4 flex flex-wrap gap-3 text-sm font-semibold text-[#52666A]">
              <span className="inline-flex items-center gap-2 rounded-full bg-mint px-4 py-1.5"><FaSignal className="text-brand" /> {course.level}</span>
              <span className="inline-flex items-center gap-2 rounded-full bg-mint px-4 py-1.5"><FaClock className="text-brand" /> {course.duration}</span>
            </div>

            <p className="mt-6 whitespace-pre-line text-lg leading-relaxed text-[#52666A]">{course.description}</p>

            {course.lessons.length > 0 && (
              <div className="mt-8">
                <h2 className="text-xl font-bold text-deep">What you will learn</h2>
                <ul className="mt-4 grid gap-2.5 sm:grid-cols-2">
                  {course.lessons.map((lesson) => (
                    <li key={lesson._id} className="flex items-start gap-3 text-[#52666A]"><FaCheckCircle className="mt-1 shrink-0 text-brand" /> {lesson.title}</li>
                  ))}
                </ul>
              </div>
            )}

            <Link to={`/admission?course=${course._id}`} className="mt-9 inline-flex rounded-2xl bg-brand px-8 py-4 text-lg font-bold text-white shadow-xl shadow-brand/30 transition duration-300 hover:-translate-y-1 hover:bg-[#207C68]">
              Apply for this course
            </Link>
          </div>
        </div>
      </div>
    </section>
  )
}

export default CourseDetail
