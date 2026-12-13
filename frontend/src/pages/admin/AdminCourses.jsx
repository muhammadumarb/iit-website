import React, { useState } from 'react'
import toast from 'react-hot-toast'
import { api, assetUrl } from '../../lib/api'
import { useFetch } from '../../hooks/useFetch'
import { getIcon, iconNames } from '../../lib/icons'
import { Async, Empty } from '../../components/ui/States'
import { Button, Field, Modal, inputClass } from '../../components/ui/Form'
import { PageTitle, Table } from '../../components/portal/ui'

const blank = { title: '', courseCode: '', description: '', level: '', duration: '', icon: 'FaCode', newBadge: false, lessons: '', totalFee: '', durationMonths: '', startDate: '' }

const CourseForm = ({ course, onClose, onSaved }) => {
  const [form, setForm] = useState(course
    ? { ...blank, ...course, lessons: (course.lessons || []).map((l) => l.title).join('\n') }
    : blank)
  const [image, setImage] = useState(null)
  const [errors, setErrors] = useState({})
  const [busy, setBusy] = useState(false)

  const set = (key, value) => { setForm({ ...form, [key]: value }); setErrors({ ...errors, [key]: undefined }) }

  // quick preview only; the server does the real calculation
  const fee = Number(form.totalFee)
  const months = Number(form.durationMonths)
  const monthlyHint = fee > 0 && months > 0 ? `About Rs. ${Math.ceil(fee / months).toLocaleString()} per month` : 'Fee is split equally across these months'

  const submit = async (e) => {
    e.preventDefault()
    const data = new FormData()
    for (const key of Object.keys(blank)) data.append(key, form[key])
    if (image) data.append('image', image)

    setBusy(true)
    try {
      if (course) await api.put(`/api/course/${course._id}`, data)
      else await api.post('/api/course', data)
      toast.success(course ? 'Course updated' : 'Course created')
      onSaved()
      onClose()
    } catch (err) {
      setErrors(err.errors || {})
      toast.error(err.message)
    } finally { setBusy(false) }
  }

  return (
    <Modal title={course ? 'Edit course' : 'Add course'} onClose={onClose} wide>
      <form onSubmit={submit} noValidate className="grid gap-4 sm:grid-cols-2">
        <Field label="Course title" error={errors.title}><input className={inputClass(errors.title)} value={form.title} onChange={(e) => set('title', e.target.value)} maxLength={100} /></Field>
        <Field label="Course code (optional)" error={errors.courseCode} hint="Example: WEB-101"><input className={inputClass(errors.courseCode)} value={form.courseCode || ''} onChange={(e) => set('courseCode', e.target.value.toUpperCase())} maxLength={24} /></Field>
        <Field label="Level" error={errors.level}><input className={inputClass(errors.level)} placeholder="Beginner" value={form.level} onChange={(e) => set('level', e.target.value)} maxLength={40} /></Field>
        <Field label="Duration" error={errors.duration}><input className={inputClass(errors.duration)} placeholder="3 months" value={form.duration} onChange={(e) => set('duration', e.target.value)} maxLength={40} /></Field>
        <Field label="Total course fee (Rs.)" error={errors.totalFee} hint="Leave empty or 0 for a free course"><input type="number" min="0" step="1" className={inputClass(errors.totalFee)} value={form.totalFee} onChange={(e) => set('totalFee', e.target.value)} /></Field>
        <Field label="Fee months" error={errors.durationMonths} hint={monthlyHint}><input type="number" min="0" max="60" step="1" className={inputClass(errors.durationMonths)} value={form.durationMonths} onChange={(e) => set('durationMonths', e.target.value)} /></Field>
        <Field label="Course start date (optional)" error={errors.startDate} className="sm:col-span-2" hint="Leave empty to count the fee months from the day a student is accepted"><input type="date" className={inputClass(errors.startDate)} value={form.startDate} onChange={(e) => set('startDate', e.target.value)} /></Field>
        <Field label="Description" error={errors.description} className="sm:col-span-2"><textarea rows={3} className={inputClass(errors.description)} value={form.description} onChange={(e) => set('description', e.target.value)} maxLength={2000} /></Field>
        <Field label="Icon"><select className={inputClass(false)} value={form.icon} onChange={(e) => set('icon', e.target.value)}>{iconNames.map((n) => <option key={n} value={n}>{n.replace('Fa', '')}</option>)}</select></Field>
        <Field label="Image (optional, max 2 MB)" error={errors.image}><input type="file" accept="image/png,image/jpeg,image/webp" onChange={(e) => setImage(e.target.files[0] || null)} className="block w-full text-sm file:mr-3 file:rounded-lg file:border-0 file:bg-mint file:px-3 file:py-2 file:font-semibold" /></Field>
        <Field label="Lessons (one per line)" hint="Shown to enrolled students as the course outline" className="sm:col-span-2"><textarea rows={5} className={inputClass(false)} value={form.lessons} onChange={(e) => set('lessons', e.target.value)} /></Field>
        <label className="flex items-center gap-2 text-sm font-semibold text-deep sm:col-span-2"><input type="checkbox" checked={form.newBadge} onChange={(e) => set('newBadge', e.target.checked)} /> Show the “NEW” badge</label>
        <div className="flex justify-end gap-2 sm:col-span-2">
          <Button type="button" variant="ghost" onClick={onClose}>Cancel</Button>
          <Button type="submit" loading={busy}>{course ? 'Save changes' : 'Create course'}</Button>
        </div>
      </form>
    </Modal>
  )
}

const AdminCourses = () => {
  const state = useFetch('/api/course')
  const [editing, setEditing] = useState(null) // null | 'new' | course
  const rows = state.data?.data || []

  const remove = async (course) => {
    if (!window.confirm(`Delete “${course.title}”?`)) return
    try {
      await api.delete(`/api/course/${course._id}`)
      toast.success('Course deleted')
      state.reload()
    } catch (err) { toast.error(err.message) }
  }

  return (
    <>
      <PageTitle title="Courses" text="Courses shown on the website and in the admission form." action={<Button onClick={() => setEditing('new')}>+ Add course</Button>} />
      <Async state={state} isEmpty={rows.length === 0} empty={<Empty title="No courses yet" text="Add your first course to show it on the website." />}>
        <Table
          rows={rows}
          columns={[
            { header: 'Course', render: (c) => {
              const Icon = getIcon(c.icon)
              return <div className="flex items-center gap-3">{c.image ? <img src={assetUrl(c.image)} alt="" className="h-10 w-10 rounded-lg object-cover" /> : <span className="grid h-10 w-10 place-items-center rounded-lg bg-mint text-brand"><Icon /></span>}<span className="font-semibold">{c.title}{c.courseCode && <span className="ml-2 text-xs font-normal text-[#647B7D]">({c.courseCode})</span>}{c.newBadge && <span className="ml-2 rounded bg-amber-100 px-1.5 py-0.5 text-[10px] font-extrabold text-amber-800">NEW</span>}</span></div>
            } },
            { header: 'Level', render: (c) => c.level },
            { header: 'Duration', render: (c) => c.duration },
            { header: 'Fee', render: (c) => (c.totalFee > 0 ? `Rs. ${c.totalFee.toLocaleString()} · ${c.durationMonths} mo` : 'Free') },
            { header: 'Lessons', render: (c) => c.lessons.length },
            { header: '', render: (c) => <div className="flex justify-end gap-2"><Button variant="ghost" onClick={() => setEditing(c)}>Edit</Button><Button variant="danger" onClick={() => remove(c)}>Delete</Button></div> },
          ]}
        />
      </Async>
      {editing && <CourseForm course={editing === 'new' ? null : editing} onClose={() => setEditing(null)} onSaved={state.reload} />}
    </>
  )
}

export default AdminCourses
