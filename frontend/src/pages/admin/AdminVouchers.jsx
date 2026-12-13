import React, { useState } from 'react'
import { Link } from 'react-router-dom'
import toast from 'react-hot-toast'
import { api } from '../../lib/api'
import { useFetch } from '../../hooks/useFetch'
import { Async, Empty } from '../../components/ui/States'
import { Badge, Button, Field, Modal, Pagination, inputClass } from '../../components/ui/Form'
import { PageTitle, StatCard, Table, Tabs, formatDay, money, voucherState } from '../../components/portal/ui'

const MarkPaid = ({ voucher, onClose, onSaved }) => {
  const [form, setForm] = useState({ paymentMethod: 'bank', receiptReference: voucher.receiptReference || '', note: '' })
  const [errors, setErrors] = useState({})
  const [busy, setBusy] = useState(false)
  const set = (key, value) => { setForm({ ...form, [key]: value }); setErrors({ ...errors, [key]: undefined }) }

  const submit = async (e) => {
    e.preventDefault()
    setBusy(true)
    try {
      await api.patch(`/api/vouchers/${voucher._id}/pay`, form)
      toast.success('Payment verified and voucher marked as paid')
      onSaved()
      onClose()
    } catch (err) {
      setErrors(err.errors || {})
      toast.error(err.message)
    } finally { setBusy(false) }
  }

  return (
    <Modal title={`Mark ${voucher.voucherNumber} as paid`} onClose={onClose}>
      <p className="mb-4 rounded-lg bg-cloud p-3 text-sm text-deep">
        <b>{voucher.studentName}</b> · {voucher.title} · {voucher.kind === 'event' ? 'Event fee' : `Month ${voucher.monthNumber}`}<br />
        Amount: <b>{money(voucher.amount)}</b>
      </p>
      <form onSubmit={submit} noValidate className="space-y-4">
        <Field label="How was it paid?" error={errors.paymentMethod}>
          <select className={inputClass(errors.paymentMethod)} value={form.paymentMethod} onChange={(e) => set('paymentMethod', e.target.value)}>
            <option value="bank">Bank</option><option value="cash">Cash</option><option value="easypaisa">Easypaisa</option><option value="other">Other</option>
          </select>
        </Field>
        <Field label={form.paymentMethod === 'cash' ? 'Receipt number (optional)' : 'Slip or transaction number'} error={errors.receiptReference}>
          <input className={inputClass(errors.receiptReference)} value={form.receiptReference} maxLength={60} onChange={(e) => set('receiptReference', e.target.value)} />
        </Field>
        <Field label="Note (optional)"><input className={inputClass(false)} value={form.note} maxLength={300} onChange={(e) => set('note', e.target.value)} /></Field>
        <div className="flex justify-end gap-2">
          <Button type="button" variant="ghost" onClick={onClose}>Cancel</Button>
          <Button type="submit" loading={busy}>Mark as paid</Button>
        </div>
      </form>
    </Modal>
  )
}

const AdminVouchers = () => {
  const [status, setStatus] = useState('')
  const [search, setSearch] = useState('')
  const [query, setQuery] = useState('')
  const [page, setPage] = useState(1)
  const [paying, setPaying] = useState(null)
  const [generating, setGenerating] = useState(false)

  const params = new URLSearchParams({ page, ...(status && { status }), ...(query && { search: query }) })
  const state = useFetch(`/api/vouchers?${params}`)
  const rows = state.data?.data || []
  const totals = state.data?.totals

  const generate = async () => {
    setGenerating(true)
    try {
      const res = await api.post('/api/vouchers/generate')
      toast.success(res.message)
      state.reload()
    } catch (err) { toast.error(err.message) } finally { setGenerating(false) }
  }

  const requestResubmission = async (voucher) => {
    if (!window.confirm(`Ask ${voucher.studentName} to send the receipt for ${voucher.voucherNumber} again?`)) return
    try {
      await api.patch(`/api/vouchers/${voucher._id}/request-resubmission`, { note: 'Please resend a clear payment receipt screenshot on WhatsApp.' })
      toast.success('Receipt returned for resubmission')
      state.reload()
    } catch (err) { toast.error(err.message) }
  }

  const undo = async (voucher) => {
    if (!window.confirm(`Set ${voucher.voucherNumber} back to unpaid?`)) return
    try {
      await api.patch(`/api/vouchers/${voucher._id}/unpay`)
      toast.success('Voucher set back to unpaid')
      state.reload()
    } catch (err) { toast.error(err.message) }
  }

  return (
    <>
      <PageTitle
        title="Fee vouchers"
        text="Created automatically when you accept a student, and every month for a course."
        action={<Button variant="outline" loading={generating} onClick={generate}>Generate now</Button>}
      />

      {totals && (
        <div className="mb-6 grid gap-4 sm:grid-cols-3">
          <StatCard label="Unpaid" value={money(totals.unpaidAmount)} tone="amber" note={`${totals.unpaidCount} voucher(s)`} />
          <StatCard label="Overdue" value={money(totals.overdueAmount)} tone={totals.overdueCount ? 'red' : 'brand'} note={`${totals.overdueCount} voucher(s)`} />
          <StatCard label="Collected" value={money(totals.paidAmount)} note={`${totals.paidCount} voucher(s)`} />
        </div>
      )}

      <Tabs value={status} onChange={(v) => { setStatus(v); setPage(1) }}
        options={[{ key: '', label: 'All' }, { key: 'unpaid', label: 'Unpaid' }, { key: 'overdue', label: 'Overdue' }, { key: 'paid', label: 'Paid' }, { key: 'cancelled', label: 'Cancelled' }]} />
      <form onSubmit={(e) => { e.preventDefault(); setQuery(search.trim()); setPage(1) }} className="mb-5 flex gap-2">
        <input className={inputClass(false)} placeholder="Search by voucher number, student or course" value={search} onChange={(e) => setSearch(e.target.value)} aria-label="Search vouchers" />
        <Button type="submit">Search</Button>
      </form>

      <Async state={state} isEmpty={rows.length === 0} empty={<Empty title="No vouchers" text="Vouchers appear here when you accept a student for a course or event that has a fee." />}>
        <Table
          rows={rows}
          columns={[
            { header: 'Voucher', render: (v) => <span className="font-mono text-xs font-bold">{v.voucherNumber}</span> },
            { header: 'Student', render: (v) => <span className="font-semibold">{v.studentName}</span> },
            { header: 'Course', render: (v) => <div><p>{v.title}{v.courseCode && <span className="ml-1 text-xs text-[#647B7D]">({v.courseCode})</span>}</p><p className="text-xs text-[#647B7D]">{v.kind === 'event' ? 'Event fee' : `Month ${v.monthNumber} of ${v.totalMonths}`}</p></div> },
            { header: 'Amount', render: (v) => <span className="whitespace-nowrap">{money(v.amount)}</span> },
            { header: 'Due', render: (v) => <span className="whitespace-nowrap">{formatDay(v.dueDate)}</span> },
            { header: 'Status', render: (v) => <div className="min-w-32"><Badge value={voucherState(v)} />{v.status === 'unpaid' && <p className="mt-1 text-xs text-[#647B7D]">{v.paymentSubmissionStatus === 'submitted' ? 'Screenshot submitted' : v.paymentSubmissionStatus === 'needs_resubmission' ? 'Resubmission needed' : 'Awaiting screenshot'}</p>}{v.status === 'paid' && <p className="mt-1 text-[10px] text-[#647B7D]">{v.paymentMethod} {v.receiptReference}</p>}</div> },
            { header: '', render: (v) => (
              <div className="flex justify-end gap-2">
                <Link to={`/admin/vouchers/${v._id}`} className="inline-flex items-center rounded-lg border border-deep/20 px-4 py-2.5 text-sm font-bold text-deep hover:border-deep">View</Link>
                {v.status === 'unpaid' && <Button onClick={() => setPaying(v)}>{v.paymentSubmissionStatus === 'submitted' ? 'Verify payment' : 'Record payment'}</Button>}
                {v.status === 'unpaid' && v.paymentSubmissionStatus === 'submitted' && <Button variant="ghost" onClick={() => requestResubmission(v)}>Request again</Button>}
                {v.status === 'paid' && <Button variant="ghost" onClick={() => undo(v)}>Undo</Button>}
              </div>
            ) },
          ]}
        />
        <Pagination page={page} totalPages={state.data?.totalPages} onChange={setPage} />
      </Async>

      {paying && <MarkPaid voucher={paying} onClose={() => setPaying(null)} onSaved={state.reload} />}
    </>
  )
}

export default AdminVouchers
