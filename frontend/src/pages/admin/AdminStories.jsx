import React, { useState } from 'react'
import toast from 'react-hot-toast'
import { api, assetUrl } from '../../lib/api'
import { useFetch } from '../../hooks/useFetch'
import { Async, Empty } from '../../components/ui/States'
import { Badge, Button, Field, Modal, inputClass } from '../../components/ui/Form'
import { PageTitle, Table } from '../../components/portal/ui'

const StoryForm = ({ story, onClose, onSaved }) => {
  const [form, setForm] = useState({ name: story?.name || '', course: story?.course || '', quote: story?.quote || '', isPublished: story?.isPublished ?? true })
  const [photo, setPhoto] = useState(null)
  const [errors, setErrors] = useState({})
  const [busy, setBusy] = useState(false)
  const set = (k, v) => { setForm({ ...form, [k]: v }); setErrors({ ...errors, [k]: undefined }) }

  const submit = async (e) => {
    e.preventDefault()
    const data = new FormData()
    Object.entries(form).forEach(([k, v]) => data.append(k, v))
    if (photo) data.append('photo', photo)
    setBusy(true)
    try {
      if (story) await api.put(`/api/stories/${story._id}`, data)
      else await api.post('/api/stories', data)
      toast.success(story ? 'Story updated' : 'Story added')
      onSaved()
      onClose()
    } catch (err) { setErrors(err.errors || {}); toast.error(err.message) } finally { setBusy(false) }
  }

  return (
    <Modal title={story ? 'Edit story' : 'Add success story'} onClose={onClose}>
      <form onSubmit={submit} noValidate className="space-y-4">
        <Field label="Student name" error={errors.name}><input className={inputClass(errors.name)} value={form.name} onChange={(e) => set('name', e.target.value)} maxLength={80} /></Field>
        <Field label="Course" error={errors.course}><input className={inputClass(errors.course)} value={form.course} onChange={(e) => set('course', e.target.value)} maxLength={100} /></Field>
        <Field label="Quote" error={errors.quote} hint="Use the student's real words, with their permission"><textarea rows={3} className={inputClass(errors.quote)} value={form.quote} onChange={(e) => set('quote', e.target.value)} maxLength={300} /></Field>
        <Field label="Photo (optional, max 2 MB)" error={errors.photo}><input type="file" accept="image/png,image/jpeg,image/webp" onChange={(e) => setPhoto(e.target.files[0] || null)} className="block w-full text-sm file:mr-3 file:rounded-lg file:border-0 file:bg-mint file:px-3 file:py-2 file:font-semibold" /></Field>
        <label className="flex items-center gap-2 text-sm font-semibold text-deep"><input type="checkbox" checked={form.isPublished} onChange={(e) => set('isPublished', e.target.checked)} /> Show on the website</label>
        <div className="flex justify-end gap-2"><Button type="button" variant="ghost" onClick={onClose}>Cancel</Button><Button type="submit" loading={busy}>{story ? 'Save changes' : 'Add story'}</Button></div>
      </form>
    </Modal>
  )
}

const AdminStories = () => {
  const state = useFetch('/api/stories?all=true')
  const [editing, setEditing] = useState(null)
  const rows = state.data?.data || []

  const remove = async (s) => {
    if (!window.confirm(`Delete the story of ${s.name}?`)) return
    try {
      await api.delete(`/api/stories/${s._id}`)
      toast.success('Story deleted')
      state.reload()
    } catch (err) { toast.error(err.message) }
  }

  return (
    <>
      <PageTitle title="Success stories" text="Student testimonials shown on the home page and Stories page." action={<Button onClick={() => setEditing('new')}>+ Add story</Button>} />
      <Async state={state} isEmpty={rows.length === 0} empty={<Empty title="No stories yet" text="Add a student testimonial to show it on the website." />}>
        <Table
          rows={rows}
          columns={[
            { header: 'Student', render: (s) => <div className="flex items-center gap-3">{s.photo ? <img src={assetUrl(s.photo)} alt="" className="h-9 w-9 rounded-full object-cover" /> : <span className="grid h-9 w-9 place-items-center rounded-full bg-mint text-xs font-bold text-brand">{s.name.slice(0, 1)}</span>}<span className="font-semibold">{s.name}</span></div> },
            { header: 'Course', render: (s) => s.course },
            { header: 'Quote', render: (s) => <span className="line-clamp-1 max-w-[280px]">{s.quote}</span> },
            { header: 'Visible', render: (s) => <Badge value={s.isPublished ? 'active' : 'disabled'} /> },
            { header: '', render: (s) => <div className="flex justify-end gap-2"><Button variant="ghost" onClick={() => setEditing(s)}>Edit</Button><Button variant="danger" onClick={() => remove(s)}>Delete</Button></div> },
          ]}
        />
      </Async>
      {editing && <StoryForm story={editing === 'new' ? null : editing} onClose={() => setEditing(null)} onSaved={state.reload} />}
    </>
  )
}

export default AdminStories
