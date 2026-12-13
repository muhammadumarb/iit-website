import React, { useState } from 'react'
import toast from 'react-hot-toast'
import { api } from '../../lib/api'
import { useFetch } from '../../hooks/useFetch'
import { Async, Empty } from '../../components/ui/States'
import { Badge, Button, Field, Modal, Pagination, inputClass } from '../../components/ui/Form'
import { PageTitle, StatCard, Table, Tabs, formatDate, money } from '../../components/portal/ui'

const Reconcile = ({ donation, onClose, onSaved }) => {
  const [status, setStatus] = useState('paid')
  const [transactionId, setTransactionId] = useState('')
  const [error, setError] = useState('')
  const [busy, setBusy] = useState(false)

  const submit = async (e) => {
    e.preventDefault()
    setBusy(true)
    try {
      await api.patch(`/api/donations/${donation._id}/reconcile`, { status, transactionId })
      toast.success('Donation updated')
      onSaved()
      onClose()
    } catch (err) { setError(err.errors?.transactionId || err.message) } finally { setBusy(false) }
  }

  return (
    <Modal title={`Update ${donation.paymentReference}`} onClose={onClose}>
      <p className="mb-4 rounded-lg bg-amber-50 p-3 text-sm text-amber-900">
        Only use this after you have checked the payment in your Easypaisa merchant portal. A donation marked paid cannot be changed again.
      </p>
      <form onSubmit={submit} className="space-y-4">
        <Field label="Result"><select className={inputClass(false)} value={status} onChange={(e) => setStatus(e.target.value)}><option value="paid">Paid</option><option value="failed">Failed</option></select></Field>
        {status === 'paid' && <Field label="Easypaisa transaction ID" error={error}><input className={inputClass(error)} value={transactionId} onChange={(e) => { setTransactionId(e.target.value); setError('') }} /></Field>}
        {status !== 'paid' && error && <p className="text-sm text-red-600">{error}</p>}
        <div className="flex justify-end gap-2"><Button type="button" variant="ghost" onClick={onClose}>Cancel</Button><Button type="submit" loading={busy}>Save</Button></div>
      </form>
    </Modal>
  )
}

const AdminDonations = () => {
  const [status, setStatus] = useState('')
  const [page, setPage] = useState(1)
  const [fixing, setFixing] = useState(null)

  const params = new URLSearchParams({ page, ...(status && { status }) })
  const state = useFetch(`/api/donations?${params}`)
  const rows = state.data?.data || []

  return (
    <>
      <PageTitle title="Donations" text="Payments are confirmed with Easypaisa by the server, never by the browser." />
      {state.data && (
        <div className="mb-6 grid gap-4 sm:grid-cols-2">
          <StatCard label="Total received" value={money(state.data.paidAmount)} />
          <StatCard label="Successful donations" value={state.data.paidCount} />
        </div>
      )}
      <Tabs value={status} onChange={(v) => { setStatus(v); setPage(1) }} options={[{ key: '', label: 'All' }, { key: 'paid', label: 'Paid' }, { key: 'pending', label: 'Pending' }, { key: 'failed', label: 'Failed' }]} />
      <Async state={state} isEmpty={rows.length === 0} empty={<Empty title="No donations" text="Donations will appear here." />}>
        <Table
          rows={rows}
          columns={[
            { header: 'Donor', render: (d) => <div><p className="font-semibold">{d.donorName}</p><p className="text-xs text-[#647B7D]">{d.email}</p></div> },
            { header: 'Amount', render: (d) => money(d.amount) },
            { header: 'Reference', render: (d) => <span className="font-mono text-xs">{d.paymentReference}</span> },
            { header: 'Transaction', render: (d) => d.transactionId || '—' },
            { header: 'Date', render: (d) => formatDate(d.createdAt) },
            { header: 'Status', render: (d) => <div><Badge value={d.paymentStatus} />{d.confirmedBy && <p className="mt-1 text-[10px] text-[#647B7D]">by {d.confirmedBy}</p>}</div> },
            { header: '', render: (d) => d.paymentStatus !== 'paid' && <Button variant="ghost" onClick={() => setFixing(d)}>Update</Button> },
          ]}
        />
        <Pagination page={page} totalPages={state.data?.totalPages} onChange={setPage} />
      </Async>
      {fixing && <Reconcile donation={fixing} onClose={() => setFixing(null)} onSaved={state.reload} />}
    </>
  )
}

export default AdminDonations
