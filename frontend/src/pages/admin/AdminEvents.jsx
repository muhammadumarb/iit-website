import React, { useState } from 'react'
import toast from 'react-hot-toast'
import { api } from '../../lib/api'
import { useFetch } from '../../hooks/useFetch'
import { iconNames } from '../../lib/icons'
import { getStatus, formatRange } from '../../data/events'
import { Async, Empty } from '../../components/ui/States'
import { Badge, Button, Field, Modal, inputClass } from '../../components/ui/Form'
import { PageTitle, Table } from '../../components/portal/ui'

const blank = { title: '', description: '', start: '', end: '', time: '', place: '', seats: '', filled: '', fee: '', tag: '', participants: '', rating: '', icon: 'FaCode' }

const EventForm = ({ event, onClose, onSaved }) => {
  const [form, setForm] = useState(event ? Object.fromEntries(Object.keys(blank).map((k) => [k, event[k] ?? ''])) : blank)
  const [image, setImage] = useState(null)
  const [errors, setErrors] = useState({})
  const [busy, setBusy] = useState(false)
  const set = (key, value) => { setForm({ ...form, [key]: value }); setErrors({ ...errors, [key]: undefined }) }
  const text = (key, label, props = {}) => (
    <Field label={label} error={errors[key]} className={props.className}>
      <input className={inputClass(errors[key])} value={form[key]} onChange={(e) => set(key, e.target.value)} {...props} />
    </Field>
  )

  const submit = async (e) => {
    e.preventDefault()
    const data = new FormData()
    for (const key of Object.keys(blank)) data.append(key, form[key])
    if (image) data.append('image', image)

    setBusy(true)
    try {
      if (event) await api.put(`/api/events/${event._id}`, data)
      else await api.post('/api/events', data)
      toast.success(event ? 'Event updated' : 'Event created')
      onSaved()
      onClose()
    } catch (err) {
      setErrors(err.errors || {})
      toast.error(err.message)
    } finally { setBusy(false) }
  }

  return (
    <Modal title={event ? 'Edit event' : 'Add event'} onClose={onClose} wide>
      <form onSubmit={submit} noValidate className="grid gap-4 sm:grid-cols-2">
        {text('title', 'Title', { className: 'sm:col-span-2', maxLength: 120 })}
        {text('start', 'Start date', { type: 'date' })}
        {text('end', 'End date (optional)', { type: 'date' })}
        {text('time', 'Time', { placeholder: '10:00 AM - 2:00 PM' })}
        {text('place', 'Place')}
        {text('seats', 'Total seats', { type: 'number', min: 0 })}
        {text('filled', 'Seats filled', { type: 'number', min: 0 })}
        {text('fee', 'Fee in Rs. (0 or empty = free)', { type: 'number', min: 0, step: 1 })}
        {text('participants', 'Participants (past events)', { type: 'number', min: 0 })}
        {text('rating', 'Rating 0-5 (past events)', { type: 'number', min: 0, max: 5, step: 0.1 })}
        {text('tag', 'Tag (optional)', { placeholder: 'Early Bird', maxLength: 30 })}
        <Field label="Icon"><select className={inputClass(false)} value={form.icon} onChange={(e) => set('icon', e.target.value)}>{iconNames.map((n) => <option key={n} value={n}>{n.replace('Fa', '')}</option>)}</select></Field>
        <Field label="Description (optional)" className="sm:col-span-2"><textarea rows={3} className={inputClass(false)} value={form.description} onChange={(e) => set('description', e.target.value)} maxLength={2000} /></Field>
        <Field label="Image (optional, max 2 MB)" error={errors.image} className="sm:col-span-2"><input type="file" accept="image/png,image/jpeg,image/webp" onChange={(e) => setImage(e.target.files[0] || null)} className="block w-full text-sm file:mr-3 file:rounded-lg file:border-0 file:bg-mint file:px-3 file:py-2 file:font-semibold" /></Field>
        <div className="flex justify-end gap-2 sm:col-span-2">
          <Button type="button" variant="ghost" onClick={onClose}>Cancel</Button>
          <Button type="submit" loading={busy}>{event ? 'Save changes' : 'Create event'}</Button>
        </div>
      </form>
    </Modal>
  )
}

const AdminEvents = () => {
  const state = useFetch('/api/events')
  const [editing, setEditing] = useState(null)
  const rows = [...(state.data?.data || [])].reverse()

  const remove = async (event) => {
    if (!window.confirm(`Delete “${event.title}”?`)) return
    try {
      await api.delete(`/api/events/${event._id}`)
      toast.success('Event deleted')
      state.reload()
    } catch (err) { toast.error(err.message) }
  }

  return (
    <>
      <PageTitle title="Events" text="Upcoming and past events shown on the website." action={<Button onClick={() => setEditing('new')}>+ Add event</Button>} />
      <Async state={state} isEmpty={rows.length === 0} empty={<Empty title="No events yet" text="Add an event to show it on the Events page." />}>
        <Table
          rows={rows}
          columns={[
            { header: 'Event', render: (e) => <span className="font-semibold">{e.title}</span> },
            { header: 'When', render: (e) => formatRange(e.start, e.end) },
            { header: 'Place', render: (e) => e.place },
            { header: 'Status', render: (e) => { const s = getStatus(e); return <Badge value={s === 'past' ? 'resolved' : s === 'ongoing' ? 'approved' : 'pending'} /> } },
            { header: 'Seats', render: (e) => (e.seats ? `${e.filled}/${e.seats}` : '—') },
            { header: 'Fee', render: (e) => <span className="whitespace-nowrap">{e.fee > 0 ? `Rs. ${e.fee.toLocaleString()}` : 'Free'}</span> },
            { header: '', render: (e) => <div className="flex justify-end gap-2"><Button variant="ghost" onClick={() => setEditing(e)}>Edit</Button><Button variant="danger" onClick={() => remove(e)}>Delete</Button></div> },
          ]}
        />
      </Async>
      {editing && <EventForm event={editing === 'new' ? null : editing} onClose={() => setEditing(null)} onSaved={state.reload} />}
    </>
  )
}

export default AdminEvents
