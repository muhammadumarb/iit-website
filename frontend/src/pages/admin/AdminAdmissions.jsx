import React, { useEffect, useState } from 'react'
import toast from 'react-hot-toast'
import { api } from '../../lib/api'
import { useFetch } from '../../hooks/useFetch'
import { Async, Empty, Spinner, ErrorBox } from '../../components/ui/States'
import { Badge, Button, Field, Modal, Pagination, inputClass } from '../../components/ui/Form'
import { PageTitle, Table, Tabs, formatDate } from '../../components/portal/ui'

const AdmissionDetail = ({ id, onClose, onChanged }) => {
  const state = useFetch(`/api/addmission/${id}`)
  const a = state.data?.data
  const [photo, setPhoto] = useState('')
  const [note, setNote] = useState('')
  const [busy, setBusy] = useState('')

  // The picture is private, so it is fetched with the login token and shown from memory.
  useEffect(() => {
    let url = ''
    api.blobUrl(`/api/addmission/${id}/photo`).then((u) => { url = u; setPhoto(u) }).catch(() => {})
    return () => url && URL.revokeObjectURL(url)
  }, [id])

  useEffect(() => { if (a) setNote(a.reviewNote || '') }, [a])

  const update = async (body, label) => {
    setBusy(label)
    try {
      await api.patch(`/api/addmission/${id}/status`, { ...body, reviewNote: note })
      toast.success(label === 'approve' ? 'Application approved. The first scheduled voucher has been generated if a course fee is due.' : 'Application updated')
      onChanged()
      state.reload()
    } catch (err) { toast.error(err.message) } finally { setBusy('') }
  }

  const row = (label, value) => <div><dt className="text-[#647B7D]">{label}</dt><dd className="font-semibold text-deep break-words">{value || '—'}</dd></div>

  return (
    <Modal title="Admission application" onClose={onClose} wide>
      {state.loading && <Spinner />}
      {state.error && <ErrorBox message={state.error} onRetry={state.reload} />}
      {a && (
        <div className="space-y-5 text-sm">
          <div className="flex items-start gap-4">
            {photo ? <img src={photo} alt={`${a.fullName}`} className="h-24 w-24 rounded-xl object-cover" /> : <div className="grid h-24 w-24 place-items-center rounded-xl bg-cloud text-[#647B7D]">No photo</div>}
            <div>
              <p className="text-xl font-bold text-deep">{a.fullName}</p>
              <p className="text-[#647B7D]">Applied {formatDate(a.createdAt)}</p>
              <div className="mt-2 flex gap-2"><Badge value={a.admissionStatus} /></div>
            </div>
          </div>

          <dl className="grid gap-3 sm:grid-cols-2">
            {row("Father's name", a.fatherName)}{row('Email', a.email)}{row('Phone', a.phone)}{row('Course', a.course?.title)}
            {row('Class', a.classMode)}{row('Branch', a.branch)}
            {row('Account', a.user && `${a.user.name} (${a.user.email})`)}
            {row('Additional information', a.additionalInformation)}
          </dl>

          <Field label="Note for the student (optional)">
            <textarea className={inputClass(false)} rows={2} maxLength={300} value={note} onChange={(e) => setNote(e.target.value)} />
          </Field>

          <div className="flex flex-wrap items-center gap-2">
            <Button loading={busy === 'approve'} disabled={a.admissionStatus === 'approved'} onClick={() => update({ admissionStatus: 'approved' }, 'approve')}>Accept</Button>
            <Button variant="danger" loading={busy === 'reject'} disabled={a.admissionStatus === 'rejected'} onClick={() => update({ admissionStatus: 'rejected' }, 'reject')}>Reject</Button>
            <Button variant="ghost" loading={busy === 'pending'} disabled={a.admissionStatus === 'pending'} onClick={() => update({ admissionStatus: 'pending' }, 'pending')}>Back to pending</Button>
            <span className="text-xs text-[#647B7D]">Fee verification is managed separately under Fee vouchers.</span>
          </div>
        </div>
      )}
    </Modal>
  )
}

const AdminAdmissions = () => {
  const [status, setStatus] = useState('')
  const [search, setSearch] = useState('')
  const [query, setQuery] = useState('')
  const [page, setPage] = useState(1)
  const [openId, setOpenId] = useState(null)

  const params = new URLSearchParams({ page, ...(status && { status }), ...(query && { search: query }) })
  const state = useFetch(`/api/addmission?${params}`)
  const rows = state.data?.data || []

  const remove = async (a) => {
    if (!window.confirm(`Delete the application of ${a.fullName}? This cannot be undone.`)) return
    try {
      await api.delete(`/api/addmission/${a._id}`)
      toast.success('Application deleted')
      state.reload()
    } catch (err) { toast.error(err.message) }
  }

  return (
    <>
      <PageTitle title="Admission applications" text="Review, accept or reject applications." />
      <Tabs value={status} onChange={(v) => { setStatus(v); setPage(1) }} options={[{ key: '', label: 'All' }, { key: 'pending', label: 'Pending' }, { key: 'approved', label: 'Accepted' }, { key: 'rejected', label: 'Rejected' }]} />
      <form onSubmit={(e) => { e.preventDefault(); setQuery(search.trim()); setPage(1) }} className="mb-5 flex gap-2">
        <input className={inputClass(false)} placeholder="Search by name, email or phone" value={search} onChange={(e) => setSearch(e.target.value)} aria-label="Search applications" />
        <Button type="submit">Search</Button>
      </form>

      <Async state={state} isEmpty={rows.length === 0} empty={<Empty title="No applications" text="Applications will appear here when students apply." />}>
        <Table
          rows={rows}
          columns={[
            { header: 'Applicant', render: (a) => <div><p className="font-semibold">{a.fullName}</p><p className="text-xs text-[#647B7D]">{a.email}</p></div> },
            { header: 'Course', render: (a) => a.course ? `${a.course.title}${a.course.courseCode ? ` (${a.course.courseCode})` : ''}` : 'Deleted course' },
            { header: 'Class', render: (a) => `${a.classMode} · ${a.branch}` },
            { header: 'Applied', render: (a) => formatDate(a.createdAt) },
            { header: 'Status', render: (a) => <Badge value={a.admissionStatus} /> },
            { header: 'Voucher', render: (a) => a.admissionStatus === 'approved' ? 'Generated on schedule' : 'Locked until approval' },
            { header: '', render: (a) => (
              <div className="flex justify-end gap-2">
                <Button variant="ghost" onClick={() => setOpenId(a._id)}>Review</Button>
                <Button variant="danger" onClick={() => remove(a)}>Delete</Button>
              </div>
            ) },
          ]}
        />
        <Pagination page={page} totalPages={state.data?.totalPages} onChange={setPage} />
      </Async>

      {openId && <AdmissionDetail id={openId} onClose={() => setOpenId(null)} onChanged={state.reload} />}
    </>
  )
}

export default AdminAdmissions
