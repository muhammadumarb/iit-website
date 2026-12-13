import React from 'react'
import { Link, useParams } from 'react-router-dom'
import toast from 'react-hot-toast'
import { FaCheckCircle, FaPrint, FaLink } from 'react-icons/fa'
import { useAuth } from '../context/AuthContext'
import { useFetch } from '../hooks/useFetch'
import { Spinner } from '../components/ui/States'
import { Button } from '../components/ui/Form'
import { CertificateView, verifyUrlFor } from '../components/certificate/Certificate'

// Public page for one certificate (the QR code on the certificate opens it).
// Anyone with the number can see it, exactly like the verify page; admins and students get a back link.
const CertificatePage = () => {
  const { number } = useParams()
  const { user } = useAuth()
  const state = useFetch(`/api/certificates/verify/${encodeURIComponent(number)}`)
  const cert = state.data?.data

  const back =
    user?.role === 'admin' ? { to: '/admin/certificates', label: 'Back to certificates' }
    : user ? { to: '/student/certificates', label: 'Back to my certificates' }
    : { to: '/verify-certificate', label: 'Verify another certificate' }

  const copyLink = async () => {
    try {
      await navigator.clipboard.writeText(verifyUrlFor(number))
      toast.success('Certificate link copied')
    } catch {
      toast.error('Could not copy the link')
    }
  }

  return (
    <section className="cert-page min-h-[70vh] bg-cloud px-4 py-8 sm:px-6">
      <div className="cert-page-inner mx-auto max-w-[1123px]">
        <div className="no-print mb-5 flex flex-wrap items-center justify-between gap-3">
          <Link to={back.to} className="text-sm font-bold text-brand hover:underline">← {back.label}</Link>
          {cert && (
            <div className="flex flex-wrap items-center gap-2">
              <span className="inline-flex items-center gap-2 rounded-full bg-mint px-4 py-2 text-sm font-bold text-deep"><FaCheckCircle className="text-brand" /> Verified by IIT</span>
              <Button variant="ghost" onClick={copyLink}><FaLink /> Copy link</Button>
              <Button onClick={() => window.print()}><FaPrint /> Print / Save as PDF</Button>
            </div>
          )}
        </div>

        {state.loading && <Spinner label="Loading certificate…" />}

        {state.error && (
          <div role="alert" className="rounded-2xl border border-red-200 bg-red-50 px-6 py-10 text-center">
            <p className="font-['Fraunces',serif] text-2xl font-semibold text-red-700">Certificate not found</p>
            <p className="mt-2 text-red-700">We could not find a certificate with the number <b>{number}</b>.</p>
            <Link to="/verify-certificate" className="mt-5 inline-block rounded-lg bg-red-600 px-5 py-2 text-sm font-bold text-white hover:bg-red-700">Verify a certificate</Link>
          </div>
        )}

        {cert && (
          <>
            <CertificateView cert={cert} />
            <p className="no-print mt-5 text-center text-sm text-[#647B7D]">
              To save a PDF, press “Print / Save as PDF” and choose <b>Save as PDF</b>. The certificate is already set to A4 landscape.
            </p>
          </>
        )}
      </div>
    </section>
  )
}

export default CertificatePage
