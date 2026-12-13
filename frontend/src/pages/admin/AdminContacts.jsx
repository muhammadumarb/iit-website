import React, { useState } from 'react'
import toast from 'react-hot-toast'
import { api } from '../../lib/api'
import { useFetch } from '../../hooks/useFetch'
import { Async, Empty } from '../../components/ui/States'
import { Badge, Button, Modal, Pagination } from '../../components/ui/Form'
import { PageTitle, Table, Tabs, formatDate } from '../../components/portal/ui'

const AdminContacts = () => {
  const [status, setStatus] = useState('')
  const [page, setPage] = useState(1)
  const [open, setOpen] = useState(null)

  const params = new URLSearchParams({ page, limit: 10, ...(status && { status }) })
  const state = useFetch(`/api/contact?${params}`)
  const rows = state.data?.data || []

  const setMessageStatus = async (message, next) => {
    try {
      const res = await api.patch(`/api/contact/${message._id}/status`, { status: next })
      setOpen((current) => (current && current._id === message._id ? res.data : current))
      state.reload()
    } catch (err) { toast.error(err.message) }
  }

  const view = (message) => {
    setOpen(message)
    if (message.status === 'new') setMessageStatus(message, 'read')
  }

  const remove = async (message) => {
    if (!window.confirm('Delete this message?')) return
    try {
      await api.delete(`/api/contact/${message._id}`)
      toast.success('Message deleted')
      setOpen(null)
      state.reload()
    } catch (err) { toast.error(err.message) }
  }

  return (
    <>
      <PageTitle title="Contact messages" text={state.data ? `${state.data.unread} unread` : ''} />
      <Tabs value={status} onChange={(v) => { setStatus(v); setPage(1) }} options={[{ key: '', label: 'All' }, { key: 'new', label: 'New' }, { key: 'read', label: 'Read' }, { key: 'resolved', label: 'Resolved' }]} />
      <Async state={state} isEmpty={rows.length === 0} empty={<Empty title="No messages" text="Messages from the contact form will appear here." />}>
        <Table
          rows={rows}
          columns={[
            { header: 'From', render: (m) => <div><p className={m.status === 'new' ? 'font-bold' : 'font-semibold'}>{m.name}</p><p className="text-xs text-[#647B7D]">{m.email}</p></div> },
            { header: 'Subject', render: (m) => <span className="line-clamp-1 max-w-[260px]">{m.subject}</span> },
            { header: 'Received', render: (m) => formatDate(m.createdAt) },
            { header: 'Status', render: (m) => <Badge value={m.status} /> },
            { header: '', render: (m) => <div className="flex justify-end gap-2"><Button variant="ghost" onClick={() => view(m)}>Open</Button><Button variant="danger" onClick={() => remove(m)}>Delete</Button></div> },
          ]}
        />
        <Pagination page={page} totalPages={state.data?.totalPages} onChange={setPage} />
      </Async>

      {open && (
        <Modal title={open.subject} onClose={() => setOpen(null)}>
          <p className="text-sm text-[#647B7D]">From <b className="text-deep">{open.name}</b> · <a className="text-brand underline" href={`mailto:${open.email}`}>{open.email}</a> · {formatDate(open.createdAt)}</p>
          {/* shown as plain text: React escapes it, so HTML typed by a visitor can never run */}
          <p className="mt-4 whitespace-pre-wrap break-words rounded-xl bg-cloud p-4 text-deep">{open.message}</p>
          <div className="mt-5 flex flex-wrap justify-end gap-2">
            <a href={`mailto:${open.email}?subject=Re: ${encodeURIComponent(open.subject)}`} className="inline-flex items-center rounded-lg border-2 border-brand px-5 py-2.5 text-sm font-bold text-brand hover:bg-brand hover:text-white">Reply by email</a>
            {open.status !== 'resolved' && <Button onClick={() => setMessageStatus(open, 'resolved')}>Mark resolved</Button>}
            {open.status === 'resolved' && <Button variant="ghost" onClick={() => setMessageStatus(open, 'read')}>Reopen</Button>}
          </div>
        </Modal>
      )}
    </>
  )
}

export default AdminContacts
