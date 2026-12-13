import React, { useState } from 'react'
import toast from 'react-hot-toast'
import { api } from '../../lib/api'
import { useFetch } from '../../hooks/useFetch'
import { Async, Empty } from '../../components/ui/States'
import { Badge, Button, Field, Modal, Pagination, inputClass } from '../../components/ui/Form'
import { PageTitle, Table, Tabs, formatDate, money } from '../../components/portal/ui'
import { formatRange } from '../../data/events'

// Rejecting asks for an optional note that the student can read.
const RejectModal = ({ request, onClose, onDone }) => {
  const [note, setNote] = useState('')
  const [busy, setBusy] = useState(false)

  const submit = async (e) => {
    e.preventDefault()
    setBusy(true)
    try {
      await api.patch(`/api/event-registrations/${request._id}/status`, { status: 'rejected', reviewNote: note })
      toast.success('Request rejected')
      onDone()
      onClose()
    } catch (err) {
      toast.error(err.message)
    } finally {
      setBusy(false)
    }
  }

  return (
    <Modal title="Reject request" onClose={onClose}>
      <p className="mb-4 text-sm text-deep"><b>{request.user.name}</b> asked to join <b>{request.event.title}</b>.</p>
      <form onSubmit={submit} className="space-y-4">
        <Field label="Note for the student (optional)">
          <textarea className={inputClass(false)} rows={3} maxLength={300} value={note} onChange={(e) => setNote(e.target.value)} />
        </Field>
        <div className="flex justify-end gap-2">
          <Button type="button" variant="ghost" onClick={onClose}>Cancel</Button>
          <Button type="submit" variant="danger" loading={busy}>Reject</Button>
        </div>
      </form>
    </Modal>
  )
}

const AdminEventRequests = () => {
  const [status, setStatus] = useState('pending')
  const [page, setPage] = useState(1)
  const [rejecting, setRejecting] = useState(null)
  const [busyId, setBusyId] = useState('')

  const params = new URLSearchParams({ page, ...(status && { status }) })
  const state = useFetch(`/api/event-registrations?${params}`)
  const rows = state.data?.data || []

  const accept = async (request) => {
    setBusyId(request._id)
    try {
      await api.patch(`/api/event-registrations/${request._id}/status`, { status: 'approved' })
      toast.success(request.event.fee > 0 ? 'Accepted. A fee voucher was created.' : 'Request accepted')
      state.reload()
    } catch (err) {
      toast.error(err.message)
    } finally {
      setBusyId('')
    }
  }

  const remove = async (request) => {
    if (!window.confirm(`Delete the request of ${request.user.name}?`)) return
    try {
      await api.delete(`/api/event-registrations/${request._id}`)
      toast.success('Request deleted')
      state.reload()
    } catch (err) {
      toast.error(err.message)
    }
  }

  return (
    <>
      <PageTitle title="Event requests" text="Accepting a request takes a seat and, if the event has a fee, creates a fee voucher." />
      <Tabs
        value={status}
        onChange={(v) => { setStatus(v); setPage(1) }}
        options={[
          { key: 'pending', label: state.data?.pending ? `Pending (${state.data.pending})` : 'Pending' },
          { key: 'approved', label: 'Accepted' },
          { key: 'rejected', label: 'Rejected' },
          { key: '', label: 'All' },
        ]}
      />

      <Async state={state} isEmpty={rows.length === 0} empty={<Empty title="No requests here" text="Requests appear when students press Register on an event." />}>
        <Table
          rows={rows.filter((r) => r.user && r.event)}
          columns={[
            { header: 'Student', render: (r) => <div><p className="font-semibold">{r.user.name}</p><p className="text-xs text-[#647B7D]">{r.user.email}</p></div> },
            { header: 'Event', render: (r) => <div><p className="font-semibold">{r.event.title}</p><p className="text-xs text-[#647B7D]">{formatRange(r.event.start, r.event.end)}</p></div> },
            { header: 'Fee', render: (r) => <span className="whitespace-nowrap">{r.event.fee > 0 ? money(r.event.fee) : 'Free'}</span> },
            { header: 'Seats', render: (r) => (r.event.seats ? `${r.event.filled}/${r.event.seats}` : '—') },
            { header: 'Requested', render: (r) => <span className="whitespace-nowrap">{formatDate(r.createdAt)}</span> },
            { header: 'Status', render: (r) => <Badge value={r.status} /> },
            { header: '', render: (r) => (
              <div className="flex justify-end gap-2">
                {r.status !== 'approved' && <Button loading={busyId === r._id} onClick={() => accept(r)}>Accept</Button>}
                {r.status !== 'rejected' && <Button variant="danger" onClick={() => setRejecting(r)}>Reject</Button>}
                <Button variant="ghost" onClick={() => remove(r)}>Delete</Button>
              </div>
            ) },
          ]}
        />
        <Pagination page={page} totalPages={state.data?.totalPages} onChange={setPage} />
      </Async>

      {rejecting && <RejectModal request={rejecting} onClose={() => setRejecting(null)} onDone={state.reload} />}
    </>
  )
}

export default AdminEventRequests
