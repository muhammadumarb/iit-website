import React, { useEffect, useState } from 'react'
import { Link, useSearchParams } from 'react-router-dom'
import toast from 'react-hot-toast'
import { api } from '../lib/api'
import { useAuth } from '../context/AuthContext'
import { useFetch } from '../hooks/useFetch'

const input =
  "w-full rounded-lg border border-deep/20 bg-white px-4 py-3 text-deep focus:border-brand focus:outline-none focus:ring-2 focus:ring-brand/30"
const inputBad = "!border-red-400 focus:!border-red-500 focus:!ring-red-200"
const label = "mb-1.5 block text-sm font-semibold text-deep"
const card = "rounded-2xl border border-deep/10 bg-white p-6 shadow-sm md:p-8"
const stepHead = "mb-6 flex items-center gap-3"
const stepNo = "grid h-7 w-7 place-items-center rounded-full bg-green-500 font-bold text-white"

const MAX_IMAGE = 2 * 1024 * 1024

const emptyForm = {
  fullName: '', fatherName: '', email: '', phone: '',
  course: '', classMode: '', branch: '', additionalInformation: '',
}

// Same rules as the backend. The backend checks again; this only gives quicker feedback.
const validate = (form, picture) => {
  const e = {}
  if (form.fullName.trim().length < 2) e.fullName = 'Please enter your name'
  if (form.fatherName.trim().length < 2) e.fatherName = "Please enter your father's name"
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(form.email.trim())) e.email = 'Please enter a valid email'
  if (!/^(?:\+92|0092|0)?3\d{9}$/.test(form.phone.replace(/[\s-]/g, ''))) e.phone = 'Enter a valid mobile number like 03XX XXXXXXX'
  if (!form.course) e.course = 'Please select a course'
  if (!form.classMode) e.classMode = 'Please select a class'
  if (!form.branch) e.branch = 'Please select a branch'
  if (!picture) e.profilePicture = 'Please upload your picture'
  else if (!['image/jpeg', 'image/png', 'image/webp'].includes(picture.type)) e.profilePicture = 'Use a JPG, PNG or WEBP image'
  else if (picture.size > MAX_IMAGE) e.profilePicture = 'Image must be smaller than 2 MB'
  return e
}

const Admissions = () => {
  const { user } = useAuth()
  const [params] = useSearchParams()
  const courses = useFetch('/api/course')
  const options = useFetch('/api/addmission/options')

  const [form, setForm] = useState({ ...emptyForm, course: params.get('course') || '' })
  const [picture, setPicture] = useState(null)
  const [errors, setErrors] = useState({})
  const [busy, setBusy] = useState(false)
  const [done, setDone] = useState(false)

  // pre-fill from the account so the student does not type it twice
  useEffect(() => {
    if (user) setForm((f) => ({ ...f, fullName: f.fullName || user.name, email: f.email || user.email }))
  }, [user])

  const onChange = (e) => {
    setForm({ ...form, [e.target.name]: e.target.value })
    setErrors({ ...errors, [e.target.name]: undefined })
  }

  const onSubmit = async (e) => {
    e.preventDefault()
    const found = validate(form, picture)
    setErrors(found)
    if (Object.keys(found).length) {
      toast.error('Please fix the highlighted fields')
      return
    }

    const data = new FormData()
    Object.entries(form).forEach(([key, value]) => data.append(key, value.trim()))
    data.append('profilePicture', picture)

    setBusy(true)
    try {
      await api.post('/api/addmission/apply', data)
      toast.success('Application submitted!')
      setDone(true)
      window.scrollTo({ top: 0, behavior: 'smooth' })
    } catch (err) {
      setErrors(err.errors || {})
      toast.error(err.message)
    } finally {
      setBusy(false)
    }
  }

  const field = (name) => `${input} ${errors[name] ? inputBad : ''}`
  const err = (name) => errors[name] && <p role="alert" className="mt-1 text-sm text-red-600">{errors[name]}</p>

  if (done) {
    return (
      <div className="grid min-h-[60vh] place-items-center bg-cloud px-4 py-14">
        <div role="status" className="max-w-md rounded-3xl border border-deep/10 bg-white p-10 text-center shadow-xl">
          <div className="mx-auto grid h-[72px] w-[72px] place-items-center rounded-full bg-mint text-3xl font-bold text-brand">✓</div>
          <h2 className="mt-5 text-2xl font-bold text-deep">Application submitted</h2>
          <p className="mt-2 text-[#52666A]">Your application is now <b>Pending Admin Approval</b>. No fee voucher has been generated yet. We will unlock your first monthly voucher after an administrator approves your application.</p>
          <Link to="/student/applications" className="mt-6 inline-block rounded-xl bg-brand px-7 py-3 font-bold text-white hover:bg-[#207C68]">Track my application</Link>
        </div>
      </div>
    )
  }

  return (
    <div className="bg-cloud">
      <div className="bg-deep text-white">
        <div className="mx-auto max-w-3xl px-4 py-12">
          <h2 className="text-3xl text-center text-white font-bold md:text-4xl">Online Admission Form</h2>
          <h4 className="mt-2 text-lg text-center text-white/80">Complete the form below to apply for admission</h4>
        </div>
      </div>

      <form onSubmit={onSubmit} noValidate className="mx-auto flex max-w-3xl flex-col gap-6 px-4 py-10">
        {/* Start */}
        <div className={card}>
          <div className={stepHead}>
            <span className={stepNo}>1</span>
            <h4 className="text-xl font-bold text-deep">Personal Information</h4>
          </div>

          <div className="grid gap-5 md:grid-cols-2">
            <div>
              <label htmlFor="fullName" className={label}>Name:</label>
              <input className={field('fullName')} type="text" id="fullName" name="fullName" autoComplete="name" value={form.fullName} onChange={onChange} />
              {err('fullName')}
            </div>
            <div>
              <label htmlFor="fatherName" className={label}>Father's Name:</label>
              <input className={field('fatherName')} type="text" id="fatherName" name="fatherName" value={form.fatherName} onChange={onChange} />
              {err('fatherName')}
            </div>
            <div>
              <label htmlFor="email" className={label}>Email:</label>
              <input className={field('email')} type="email" id="email" name="email" autoComplete="email" value={form.email} onChange={onChange} />
              {err('email')}
            </div>
            <div>
              <label htmlFor="phone" className={label}>Phone:</label>
              <input className={field('phone')} type="tel" id="phone" name="phone" placeholder="03XX XXXXXXX" autoComplete="tel" value={form.phone} onChange={onChange} />
              {err('phone')}
            </div>
            <div className="md:col-span-2">
              <label htmlFor="profilePicture" className={label}>Upload picture:</label>
              <input
                type="file" id="profilePicture" name="profilePicture" accept="image/png,image/jpeg,image/webp"
                onChange={(e) => { setPicture(e.target.files[0] || null); setErrors({ ...errors, profilePicture: undefined }) }}
                className="block w-full text-sm text-deep file:mr-4 file:rounded-lg file:border-0 file:bg-mint file:px-4 file:py-2.5 file:font-semibold file:text-deep hover:file:bg-brand hover:file:text-white"
              />
              <p className="mt-1 text-xs text-[#647B7D]">JPG, PNG or WEBP, up to 2 MB.</p>
              {err('profilePicture')}
            </div>
          </div>
        </div>

        {/* center*/}
        <div className={card}>
          <div className={stepHead}>
            <span className={stepNo}>2</span>
            <h4 className="text-xl font-bold text-deep">Course & Location Selection</h4>
          </div>

          {(courses.error || options.error) && (
            <p role="alert" className="mb-4 rounded-lg bg-red-50 p-3 text-sm text-red-700">
              Could not load the course list. <button type="button" onClick={() => { courses.reload(); options.reload() }} className="font-bold underline">Try again</button>
            </p>
          )}

          <div className="grid gap-5 md:grid-cols-2">
            <div className="md:col-span-2">
              <label htmlFor="course" className={label}>Select Course:</label>
              <select className={field('course')} id="course" name="course" value={form.course} onChange={onChange} disabled={courses.loading}>
                <option value="" disabled>{courses.loading ? 'Loading courses…' : '--Select a course--'}</option>
                {(courses.data?.data || []).map((c) => <option key={c._id} value={c._id}>{c.title}{c.courseCode ? ` (${c.courseCode})` : ''}</option>)}
              </select>
              {err('course')}
            </div>
            <div>
              <label htmlFor="classMode" className={label}>Choice of Class:</label>
              <select className={field('classMode')} id="classMode" name="classMode" value={form.classMode} onChange={onChange} disabled={options.loading}>
                <option value="" disabled>--Select a class--</option>
                {(options.data?.data.classModes || []).map((m) => <option key={m} value={m}>{m}</option>)}
              </select>
              {err('classMode')}
            </div>
            <div>
              <label htmlFor="branch" className={label}>Branch:</label>
              <select className={field('branch')} id="branch" name="branch" value={form.branch} onChange={onChange} disabled={options.loading}>
                <option value="" disabled>--Select a branch--</option>
                {(options.data?.data.branches || []).map((b) => <option key={b} value={b}>{b}</option>)}
              </select>
              {err('branch')}
            </div>
            <div className="md:col-span-2">
              <label htmlFor="additionalInformation" className={label}>Additional information (optional):</label>
              <textarea className={input} id="additionalInformation" name="additionalInformation" rows={4} maxLength={500} value={form.additionalInformation} onChange={onChange} />
            </div>
          </div>
        </div>

        {/* laast */}
        <div className={card}>
          <div className={stepHead}>
            <span className={stepNo}>3</span>
            <h4 className="text-xl font-bold text-deep">Payment Information</h4>
          </div>
          <p className="rounded-lg bg-mint p-4 text-sm text-deep">
            Your application will first be reviewed by an administrator. No fee voucher is generated at this stage. If approved, your first monthly installment voucher and payment instructions will appear in your student dashboard.
          </p>
        </div>

        <button
          type="submit"
          disabled={busy}
          className="flex items-center justify-center gap-3 rounded-xl bg-brand px-8 py-4 text-lg font-bold text-white transition-colors hover:bg-deep disabled:cursor-wait disabled:opacity-70"
        >
          {busy && <span className="h-5 w-5 animate-spin rounded-full border-2 border-white/40 border-t-white"></span>}
          {busy ? 'Submitting…' : 'Submit application'}
        </button>
      </form>
    </div>
  )
}

export default Admissions
