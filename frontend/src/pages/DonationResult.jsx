import React, { useEffect, useState } from 'react'
import { Link, useSearchParams } from 'react-router-dom'
import { api } from '../lib/api'
import { Spinner } from '../components/ui/States'

// Easypaisa sends the donor back here. What we show comes from OUR server (which asked
// Easypaisa), never from the address bar, so typing ?status=success changes nothing.
const DonationResult = () => {
  const [params] = useSearchParams()
  const reference = params.get('ref') || ''
  const [donation, setDonation] = useState(null)
  const [state, setState] = useState('loading') // loading | found | missing | error
  const [tries, setTries] = useState(0)

  useEffect(() => {
    if (!/^DON-[A-F0-9]{12}$/.test(reference)) { setState('missing'); return }
    let active = true
    api.get(`/api/donations/status/${reference}`)
      .then((res) => { if (active) { setDonation(res.data); setState('found') } })
      .catch((err) => { if (active) setState(err.status === 404 ? 'missing' : 'error') })
    return () => { active = false }
  }, [reference, tries])

  // while the server is still waiting for Easypaisa, check again a few times
  useEffect(() => {
    if (donation?.status !== 'pending' || tries >= 5) return
    const timer = setTimeout(() => setTries((n) => n + 1), 4000)
    return () => clearTimeout(timer)
  }, [donation, tries])

  const box = 'mx-auto max-w-md rounded-3xl border border-deep/10 bg-white p-10 text-center shadow-xl'

  return (
    <div className="grid min-h-[60vh] place-items-center bg-cloud px-4 py-14">
      {state === 'loading' && <Spinner label="Checking your payment…" />}

      {state === 'missing' && (
        <div className={box}>
          <h2 className="text-2xl font-bold text-deep">Donation not found</h2>
          <p className="mt-2 text-[#52666A]">We could not find this donation. If money was deducted, please contact us with your reference.</p>
          <Link to="/donate" className="mt-6 inline-block rounded-xl bg-brand px-7 py-3 font-bold text-white">Back to donations</Link>
        </div>
      )}

      {state === 'error' && (
        <div className={box}>
          <h2 className="text-2xl font-bold text-deep">Could not check your payment</h2>
          <p className="mt-2 text-[#52666A]">Please refresh this page in a moment. Your reference is <b>{reference}</b>.</p>
        </div>
      )}

      {state === 'found' && donation.status === 'paid' && (
        <div role="status" className={box}>
          <div className="mx-auto grid h-[72px] w-[72px] place-items-center rounded-full bg-mint text-3xl font-bold text-brand">✓</div>
          <h2 className="mt-5 text-2xl font-bold text-deep">Thank you for your donation</h2>
          <p className="mt-2 text-[#52666A]">We received Rs. {donation.amount.toLocaleString()}. Reference: <b>{donation.reference}</b></p>
          <Link to="/" className="mt-6 inline-block rounded-xl bg-brand px-7 py-3 font-bold text-white">Back to home</Link>
        </div>
      )}

      {state === 'found' && donation.status === 'pending' && (
        <div role="status" className={box}>
          <div className="mx-auto h-12 w-12 animate-spin rounded-full border-4 border-brand/20 border-t-brand"></div>
          <h2 className="mt-5 text-2xl font-bold text-deep">Confirming your payment</h2>
          <p className="mt-2 text-[#52666A]">
            {tries < 5
              ? 'This usually takes a few seconds. Please keep this page open.'
              : 'We have not received a confirmation yet. If money was deducted, it will be confirmed shortly. Contact us if it is not.'}
          </p>
          <p className="mt-3 text-sm text-[#647B7D]">Reference: <b>{donation.reference}</b></p>
        </div>
      )}

      {state === 'found' && donation.status === 'failed' && (
        <div role="alert" className={box}>
          <div className="mx-auto grid h-[72px] w-[72px] place-items-center rounded-full bg-red-50 text-3xl font-bold text-red-500">×</div>
          <h2 className="mt-5 text-2xl font-bold text-deep">Payment was not completed</h2>
          <p className="mt-2 text-[#52666A]">No money was taken. You can try again whenever you are ready.</p>
          <Link to="/donate" className="mt-6 inline-block rounded-xl bg-brand px-7 py-3 font-bold text-white">Try again</Link>
        </div>
      )}
    </div>
  )
}

export default DonationResult
