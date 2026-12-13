import React, { useEffect, useMemo, useState } from 'react'
import { Link } from 'react-router-dom'
import toast from 'react-hot-toast'
import { FaSearch, FaEye } from 'react-icons/fa'
import { api } from '../../lib/api'
import { useFetch } from '../../hooks/useFetch'
import { Async, Empty } from '../../components/ui/States'
import { Button, Field, Modal, Pagination, inputClass } from '../../components/ui/Form'
import { PageTitle, Table, formatDate } from '../../components/portal/ui'
import { CertificateView, periodText } from '../../components/certificate/Certificate'

const today = () => new Date().toISOString().slice(0, 10)

// Pick a student whose admission was approved: name, father's name, course and account are filled in for you.
const StudentPicker = ({ onPick }) => {
  const [query, setQuery] = useState('')
  const [debounced, setDebounced] = useState('')
  useEffect(() => {
    const id = setTimeout(() => setDebounced(query.trim()), 300)
    return () => clearTimeout(id)
  }, [query])

  const state = useFetch(debounced.length >= 2 ? `/api/addmission?status=approved&limit=6&search=${encodeURIComponent(debounced)}` : null)
  const results = debounced.length >= 2 ? state.data?.data || [] : []

  return (
    <div className="rounded-xl border border-dashed border-brand/50 bg-mint/50 p-3">
      <label className="mb-1.5 block text-sm font-semibold text-deep">Find an enrolled student <span className="font-normal text-[#647B7D]">(optional, fills the form)</span></label>
      <div className="relative">
        <FaSearch className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-[#647B7D]" />
        <input className={`${inputClass(false)} pl-9`} placeholder="Search by name, email or phone" value={query} onChange={(e) => setQuery(e.target.value)} />
      </div>
      {debounced.length >= 2 && !state.loading && results.length === 0 && <p className="mt-2 text-sm text-[#647B7D]">No approved student found. You can type the details below.</p>}
      {results.length > 0 && (
        <ul className="mt-2 divide-y divide-deep/10 overflow-hidden rounded-lg border border-deep/10 bg-white">
          {results.map((a) => (
            <li key={a._id}>
              <button type="button" onClick={() => { onPick(a); setQuery(''); setDebounced('') }} className="block w-full px-3 py-2 text-left text-sm hover:bg-mint">
                <span className="font-bold text-deep">{a.fullName}</span> <span className="text-[#647B7D]">S/o {a.fatherName}</span>
                <span className="block text-xs text-brand">{a.course?.title}</span>
              </button>
            </li>
          ))}
        </ul>
      )}
    </div>
  )
}

const CertificateForm = ({ onClose, onSaved }) => {
  const courses = useFetch('/api/course')
  const courseList = courses.data?.data || []
  const [form, setForm] = useState({ certificateNumber: '', studentName: '', fatherName: '', course: '', duration: '', startDate: '', endDate: '', issuedAt: today(), student: '' })
  const [errors, setErrors] = useState({})
  const [busy, setBusy] = useState(false)

  const set = (k, v) => { setForm((f) => ({ ...f, [k]: v })); setErrors((e) => ({ ...e, [k]: undefined })) }
  const selected = courseList.find((c) => c._id === form.course)

  // choosing a course fills its duration (the admin can still change it)
  const chooseCourse = (id) => {
    const course = courseList.find((c) => c._id === id)
    setForm((f) => ({ ...f, course: id, duration: course?.duration || f.duration }))
    setErrors((e) => ({ ...e, course: undefined }))
  }

  const pick = (admission) => {
    const course = courseList.find((c) => c._id === admission.course?._id)
    setForm((f) => ({
      ...f,
      studentName: admission.fullName, fatherName: admission.fatherName, student: admission.user || '',
      course: admission.course?._id || f.course, duration: course?.duration || f.duration,
    }))
    setErrors({})
  }

  const preview = useMemo(() => ({
    number: form.certificateNumber.trim().toUpperCase() || `IIT-${(form.issuedAt || today()).slice(0, 4)}-###`,
    name: form.studentName.trim(), fatherName: form.fatherName.trim(), course: selected?.title || '',
    duration: form.duration.trim(), startDate: form.startDate, endDate: form.endDate, issued: form.issuedAt,
  }), [form, selected])

  const submit = async (e) => {
    e.preventDefault()
    setBusy(true)
    try {
      await api.post('/api/certificates', form)
      toast.success('Certificate created')
      onSaved()
      onClose()
    } catch (err) { setErrors(err.errors || {}); toast.error(err.message) } finally { setBusy(false) }
  }

  return (
    <Modal title="Issue certificate" onClose={onClose} wide="xl">
      <div className="grid gap-6 lg:grid-cols-[minmax(0,380px)_minmax(0,1fr)]">
        <form onSubmit={submit} noValidate className="space-y-4">
          <StudentPicker onPick={pick} />
          <Field label="Student name" error={errors.studentName}><input className={inputClass(errors.studentName)} value={form.studentName} onChange={(e) => set('studentName', e.target.value)} /></Field>
          <Field label="Father's name (printed as S/o)" error={errors.fatherName}><input className={inputClass(errors.fatherName)} value={form.fatherName} onChange={(e) => set('fatherName', e.target.value)} /></Field>
          <Field label="Course" error={errors.course}>
            <select className={inputClass(errors.course)} value={form.course} onChange={(e) => chooseCourse(e.target.value)}>
              <option value="">-- Select a course --</option>
              {courseList.map((c) => <option key={c._id} value={c._id}>{c.title}</option>)}
            </select>
          </Field>
          <Field label="Course duration" error={errors.duration} hint="e.g. 3 Months. Filled from the course; you can change it."><input className={inputClass(errors.duration)} value={form.duration} onChange={(e) => set('duration', e.target.value)} /></Field>
          <div className="grid gap-4 sm:grid-cols-2">
            <Field label="Course start" error={errors.startDate}><input type="date" className={inputClass(errors.startDate)} value={form.startDate} onChange={(e) => set('startDate', e.target.value)} /></Field>
            <Field label="Course end" error={errors.endDate}><input type="date" className={inputClass(errors.endDate)} value={form.endDate} onChange={(e) => set('endDate', e.target.value)} /></Field>
          </div>
          <Field label="Issue date" error={errors.issuedAt}><input type="date" className={inputClass(errors.issuedAt)} value={form.issuedAt} onChange={(e) => set('issuedAt', e.target.value)} /></Field>
          <Field label="Certificate number" error={errors.certificateNumber} hint="Leave empty to generate the next number automatically (IIT-2026-001, …)."><input className={inputClass(errors.certificateNumber)} value={form.certificateNumber} onChange={(e) => set('certificateNumber', e.target.value)} placeholder="Automatic" /></Field>
          <div className="flex justify-end gap-2 pt-1"><Button type="button" variant="ghost" onClick={onClose}>Cancel</Button><Button type="submit" loading={busy}>Create certificate</Button></div>
        </form>

        <div className="min-w-0 lg:sticky lg:top-4 lg:self-start">
          <p className="mb-2 text-xs font-bold uppercase tracking-wider text-brand">Live preview</p>
          <CertificateView cert={preview} />
          <p className="mt-2 text-xs text-[#647B7D]">The QR code on the certificate opens its verification page.</p>
        </div>
      </div>
    </Modal>
  )
}

const AdminCertificates = () => {
  const [page, setPage] = useState(1)
  const [adding, setAdding] = useState(false)
  const state = useFetch(`/api/certificates?page=${page}`)
  const rows = state.data?.data || []

  const remove = async (c) => {
    if (!window.confirm(`Delete certificate ${c.certificateNumber}? It will no longer verify.`)) return
    try {
      await api.delete(`/api/certificates/${c._id}`)
      toast.success('Certificate deleted')
      state.reload()
    } catch (err) { toast.error(err.message) }
  }

  return (
    <>
      <PageTitle title="Certificates" text="Only admins can issue certificates. Students and visitors can view and verify them." action={<Button onClick={() => setAdding(true)}>+ Issue certificate</Button>} />
      <Async state={state} isEmpty={rows.length === 0} empty={<Empty title="No certificates" text="Issue a certificate so it can be printed and verified online." />}>
        <Table
          rows={rows}
          columns={[
            { header: 'Number', render: (c) => <span className="font-mono font-semibold">{c.certificateNumber}</span> },
            { header: 'Student', render: (c) => <div><p className="font-semibold">{c.studentName}</p>{c.fatherName && <p className="text-xs text-[#647B7D]">S/o {c.fatherName}</p>}</div> },
            { header: 'Course', render: (c) => <div><p>{c.courseTitle}</p>{periodText(c) && <p className="text-xs text-[#647B7D]">{periodText(c).replace(/ {3}•  {3}/, ' · ')}</p>}</div> },
            { header: 'Issued', render: (c) => formatDate(c.issuedAt) },
            { header: 'Actions', render: (c) => (
              <div className="flex justify-end gap-2">
                <Link to={`/certificate/${encodeURIComponent(c.certificateNumber)}`} className="inline-flex items-center gap-2 rounded-lg border-2 border-brand px-4 py-2 text-sm font-bold text-brand transition hover:bg-brand hover:text-white"><FaEye /> View / Print</Link>
                <Button variant="danger" onClick={() => remove(c)}>Delete</Button>
              </div>
            ) },
          ]}
        />
        <Pagination page={page} totalPages={state.data?.totalPages} onChange={setPage} />
      </Async>
      {adding && <CertificateForm onClose={() => setAdding(false)} onSaved={state.reload} />}
    </>
  )
}

export default AdminCertificates
