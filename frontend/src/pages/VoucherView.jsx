import React, { useMemo, useState } from 'react'
import { Link, useParams } from 'react-router-dom'
import toast from 'react-hot-toast'
import { useAuth } from '../context/AuthContext'
import { useFetch } from '../hooks/useFetch'
import { api } from '../lib/api'
import { Spinner, ErrorBox } from '../components/ui/States'
import { Button, Field, inputClass } from '../components/ui/Form'
import { formatDay, money, voucherState } from '../components/portal/ui'
import logo from '../assets/logo.png'

const methodName = { bank: 'Bank', cash: 'Cash', easypaisa: 'EasyPaisa', other: 'Other' }

const Copy = ({ label, voucher, payment }) => {
  const state = voucherState(voucher)
  const row = (name, value) => (
    <div className="flex justify-between gap-4 border-b border-dashed border-deep/20 py-1.5 text-sm">
      <dt className="text-[#52666A]">{name}</dt>
      <dd className="break-all text-right font-semibold text-deep">{value}</dd>
    </div>
  )

  return (
    <section className="print-copy rounded-xl border-2 border-deep/70 p-4 sm:p-6 print:p-4">
      <div className="flex items-center justify-between gap-4 border-b-2 border-deep/70 pb-3">
        <div className="flex min-w-0 items-center gap-3">
          <img src={logo} alt="IIT logo" className="h-11 w-11 rounded-lg object-contain" />
          <div>
            <p className="font-bold leading-tight text-deep">Institute of Information Technology</p>
            <p className="text-xs font-semibold tracking-widest text-brand">FEE VOUCHER</p>
          </div>
        </div>
        <span className="shrink-0 rounded-md bg-deep px-3 py-1 text-xs font-bold uppercase tracking-wider text-white">{label}</span>
      </div>

      <div className="mt-4 grid gap-x-8 sm:grid-cols-2 print:mt-3 print:grid-cols-2">
        <dl>
          {row('Voucher no.', <span className="font-mono">{voucher.voucherNumber}</span>)}
          {voucher.admission ? row('Application ID', <span className="font-mono">{voucher.admission}</span>) : null}
          {row('Student', voucher.studentName)}
          {voucher.kind === 'course' && voucher.studentEmail ? row('Email', voucher.studentEmail) : null}
          {voucher.kind === 'course' && voucher.studentPhone ? row('Phone', voucher.studentPhone) : null}
          {row(voucher.kind === 'event' ? 'Event' : 'Course', voucher.title)}
          {voucher.kind === 'course' && voucher.courseCode ? row('Course code', voucher.courseCode) : null}
          {row(voucher.kind === 'event' ? 'Fee for' : 'Installment', voucher.kind === 'event' ? 'Event fee' : `${voucher.monthNumber} of ${voucher.totalMonths}`)}
        </dl>
        <dl>
          {row(voucher.kind === 'event' ? 'Event date' : 'Fee period', voucher.kind === 'event' ? formatDay(voucher.periodStart) : `${formatDay(voucher.periodStart)} to ${formatDay(voucher.periodEnd)}`)}
          {row('Issue date', formatDay(voucher.issueDate))}
          {row('Due date', formatDay(voucher.dueDate))}
          {row('Status', <span className={state === 'paid' ? 'text-emerald-700' : state === 'overdue' ? 'text-red-600' : 'text-amber-700'}>{state.toUpperCase()}</span>)}
        </dl>
      </div>

      <div className="mt-4 flex items-center justify-between gap-3 rounded-lg bg-mint px-4 py-3 sm:px-5">
        <span className="font-bold text-deep">Amount payable</span>
        <span className="font-['Fraunces',serif] text-2xl font-semibold text-deep sm:text-3xl">{money(voucher.amount)}</span>
      </div>

      {voucher.status === 'paid' ? (
        <p className="mt-4 rounded-lg border border-emerald-300 bg-emerald-50 p-3 text-sm font-semibold text-emerald-800">
          Payment verified on {formatDay(voucher.paidAt?.slice(0, 10))} · {methodName[voucher.paymentMethod] || 'Payment'}
          {voucher.receiptReference ? ` · ${voucher.receiptReference}` : ''}
        </p>
      ) : label === 'Student copy' && (
        <div className="mt-4 text-sm">
          <p className="font-bold text-deep">Payment instructions</p>
          {payment?.lines?.length ? (
            <dl className="mt-1">{payment.lines.map((line) => <React.Fragment key={line.label}>{row(line.label, line.value)}</React.Fragment>)}</dl>
          ) : (
            <p className="mt-1 text-[#52666A]">Please contact the IIT office for payment details.</p>
          )}
          {payment?.note && <p className="mt-2 rounded-lg bg-cloud p-3 text-xs text-[#52666A]">{payment.note}</p>}
        </div>
      )}

      {label === 'Office copy' && (
        <div className="mt-6 flex justify-between gap-6 text-xs text-[#52666A]">
          <p className="flex-1 border-t border-deep/50 pt-1">Received by (signature and stamp)</p>
          <p className="flex-1 border-t border-deep/50 pt-1">Date</p>
        </div>
      )}
    </section>
  )
}

const VoucherView = () => {
  const { id } = useParams()
  const { user } = useAuth()
  const state = useFetch(`/api/vouchers/${id}`)
  const [receiptReference, setReceiptReference] = useState('')
  const [submitting, setSubmitting] = useState(false)
  const back = user?.role === 'admin' ? '/admin/vouchers' : '/student/fees'

  const voucher = state.data?.data
  const payment = state.data?.payment
  const whatsappUrl = useMemo(() => {
    if (!voucher || !payment?.whatsappNumber) return ''
    const message = [
      'Assalam-o-Alaikum IIT Accounts Team,',
      'I have paid my course fee. Please find my payment receipt screenshot attached.',
      `Student: ${voucher.studentName}`,
      `Course: ${voucher.title}`,
      `Voucher: ${voucher.voucherNumber}`,
      `Voucher ID: ${voucher._id}`,
      ...(voucher.admission ? [`Application ID: ${voucher.admission}`] : []),
      `Installment: ${voucher.monthNumber} of ${voucher.totalMonths}`,
      `Amount: Rs. ${voucher.amount}`,
      `Due date: ${voucher.dueDate}`,
    ].join('\n')
    return `https://wa.me/${payment.whatsappNumber}?text=${encodeURIComponent(message)}`
  }, [voucher, payment])

  const confirmScreenshotSent = async () => {
    setSubmitting(true)
    try {
      await api.patch(`/api/vouchers/${id}/receipt-submitted`, { receiptReference: receiptReference.trim() })
      toast.success('Screenshot submission recorded. The office will verify your payment.')
      state.reload()
    } catch (error) {
      toast.error(error.message)
    } finally {
      setSubmitting(false)
    }
  }

  if (state.loading) return <Spinner label="Loading voucher…" />
  if (state.error) {
    return (
      <>
        <ErrorBox message={state.error === 'Voucher not found' || state.error === 'Invalid ID' ? 'This voucher could not be found.' : state.error} onRetry={state.reload} />
        <p className="mt-6 text-center"><Link to={back} className="font-bold text-brand underline">Back to vouchers</Link></p>
      </>
    )
  }

  const submissionStatus = voucher.paymentSubmissionStatus || 'not_submitted'
  const isStudent = user?.role !== 'admin'

  return (
    <>
      <div className="no-print mb-5 flex flex-wrap items-center justify-between gap-3">
        <Link to={back} className="text-sm font-bold text-brand hover:underline">← Back to vouchers</Link>
        <Button onClick={() => window.print()}>Print voucher</Button>
      </div>

      <div className="print-sheet space-y-5 rounded-2xl bg-white p-3 shadow-sm sm:p-6 print:space-y-3 print:p-0">
        <Copy label="Student copy" voucher={voucher} payment={payment} />
        <p className="text-center text-xs tracking-widest text-[#647B7D] print:block">- - - - - - - - - - - - - - cut here - - - - - - - - - - - - - -</p>
        <Copy label="Office copy" voucher={voucher} payment={payment} />
      </div>

      {isStudent && voucher.status === 'unpaid' && (
        <section className="no-print mt-5 rounded-2xl border border-deep/10 bg-white p-4 shadow-sm sm:p-6">
          <h2 className="text-lg font-bold text-deep">Submit your payment receipt</h2>
          <p className="mt-1 text-sm leading-6 text-[#52666A]">Pay the installment using one of the methods printed above. Take a clear screenshot of the successful transaction and send it to IIT on WhatsApp.</p>

          {submissionStatus === 'submitted' ? (
            <div className="mt-4 rounded-xl border border-amber-200 bg-amber-50 p-4 text-sm text-amber-900" role="status">
              <p className="font-bold">Screenshot submission recorded</p>
              <p className="mt-1">Your receipt is awaiting verification by the accounts team. You do not need to submit it again unless the office contacts you.</p>
            </div>
          ) : (
            <>
              {submissionStatus === 'needs_resubmission' && (
                <p className="mt-3 rounded-lg border border-red-200 bg-red-50 p-3 text-sm text-red-800" role="alert">
                  The office needs you to send your receipt again. {voucher.note ? `Office note: ${voucher.note}` : 'Please send a clear screenshot showing the transaction details.'}
                </p>
              )}
              {payment?.whatsappNumber ? (
                <a href={whatsappUrl} target="_blank" rel="noreferrer" className="mt-4 inline-flex min-h-11 w-full items-center justify-center rounded-lg bg-[#168A55] px-5 py-3 text-sm font-bold text-white hover:bg-[#117347] sm:w-auto">
                  Open WhatsApp with voucher details
                </a>
              ) : (
                <p className="mt-3 rounded-lg bg-cloud p-3 text-sm text-deep">WhatsApp contact is not configured yet. Please contact the IIT office.</p>
              )}
              <div className="mt-4 grid gap-3 sm:max-w-xl sm:grid-cols-[1fr_auto] sm:items-end">
                <Field label="Transaction / receipt reference (optional)">
                  <input className={inputClass(false)} value={receiptReference} maxLength={60} onChange={(event) => setReceiptReference(event.target.value)} placeholder="Enter transaction ID if available" />
                </Field>
                <Button loading={submitting} disabled={!payment?.whatsappNumber} onClick={confirmScreenshotSent}>I've sent the screenshot</Button>
              </div>
              <p className="mt-2 text-xs text-[#647B7D]">After sending the screenshot in WhatsApp, return here and confirm. This records your submission; it does not mark the fee as paid.</p>
            </>
          )}
        </section>
      )}
    </>
  )
}

export default VoucherView
