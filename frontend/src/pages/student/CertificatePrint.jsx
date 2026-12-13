import React from 'react'
import { useParams } from 'react-router-dom'
import { useFetch } from '../../hooks/useFetch'
import { Spinner, ErrorBox } from '../../components/ui/States'
import logo from '../../assets/logo.png'

const dateText = (value) => value ? new Date(value).toLocaleDateString('en-GB', { day: '2-digit', month: 'long', year: 'numeric' }) : '—'

const CertificatePrint = () => {
  const { id } = useParams()
  const state = useFetch(`/api/certificates/mine/${id}`)
  const c = state.data?.data
  const verificationUrl = c ? `${window.location.origin}/verify-certificate?number=${encodeURIComponent(c.number)}` : ''
  const qrUrl = verificationUrl ? `https://api.qrserver.com/v1/create-qr-code/?size=170x170&margin=6&data=${encodeURIComponent(verificationUrl)}` : ''

  if (state.loading) return <div className="p-10"><Spinner label="Loading certificate…" /></div>
  if (state.error || !c) return <div className="mx-auto max-w-3xl p-8"><ErrorBox message={state.error || 'Certificate not found'} /></div>

  return (
    <main className="mx-auto max-w-6xl px-4 py-8 sm:px-6">
      <div className="no-print mb-5 flex flex-wrap items-center justify-between gap-3">
        <div><h1 className="text-xl font-bold text-deep">Your IIT certificate</h1><p className="text-sm text-[#647B7D]">Use Print / Save as PDF to download a copy.</p></div>
        <button onClick={() => window.print()} className="rounded-xl bg-brand px-5 py-3 font-bold text-white">Print / Download PDF</button>
      </div>

      <section className="certificate-sheet relative mx-auto flex min-h-[560px] w-full max-w-[1120px] flex-col justify-between overflow-hidden border-[12px] border-[#183D43] bg-[#fffefa] p-8 text-center shadow-xl sm:min-h-[650px] sm:p-12">
        <div className="pointer-events-none absolute inset-3 border border-[#B99A57]" />
        <div className="relative flex items-center justify-center gap-4">
          <img src={logo} alt="IIT logo" className="h-20 w-auto object-contain" />
          <div className="text-left"><p className="text-2xl font-black tracking-[0.18em] text-[#183D43]">IIT</p><p className="text-xs font-semibold uppercase tracking-[0.2em] text-[#8C7441]">Institute of Information Technology</p></div>
        </div>
        <div className="relative py-5">
          <p className="text-sm font-bold uppercase tracking-[0.35em] text-[#9A7B3F]">Certificate of Completion</p>
          <h2 className="mt-5 font-serif text-4xl font-bold text-[#183D43] sm:text-5xl">This is to certify that</h2>
          <p className="mx-auto mt-7 max-w-3xl border-b border-[#B99A57] pb-3 font-serif text-4xl font-semibold text-[#183D43] sm:text-5xl">{c.name}</p>
          <p className="mt-3 text-lg text-[#52666A]">S/O <strong className="text-[#183D43]">{c.fatherName}</strong></p>
          <p className="mx-auto mt-7 max-w-3xl text-lg leading-8 text-[#52666A]">has successfully completed the course</p>
          <h3 className="mt-2 text-3xl font-bold text-[#183D43]">{c.course}</h3>
          <p className="mt-2 text-base text-[#52666A]">Course duration: <strong>{c.duration}</strong></p>
          <p className="mt-5 text-base text-[#52666A]">Completed on <strong className="text-[#183D43]">{dateText(c.completedAt)}</strong></p>
        </div>
        <div className="relative grid grid-cols-3 items-end gap-4 text-left">
          <div className="pb-2"><div className="mb-2 border-t border-[#183D43] pt-2 text-sm font-semibold text-[#183D43]">Director</div><p className="text-xs text-[#647B7D]">IIT</p><p className="mt-1 text-xs italic text-[#647B7D]">Signature placeholder</p></div>
          <div className="text-center"><p className="text-[10px] uppercase tracking-widest text-[#647B7D]">Certificate ID</p><p className="mt-1 break-all font-mono text-sm font-bold text-[#183D43]">{c.number}</p><p className="mt-2 text-xs text-[#647B7D]">Issued {dateText(c.issued)}</p></div>
          <div className="flex flex-col items-end"><img src={qrUrl} alt="Scan to verify this certificate" referrerPolicy="no-referrer" className="h-24 w-24 object-contain" /><p className="mt-1 text-[10px] text-[#647B7D]">Scan to verify</p></div>
        </div>
      </section>
      <p className="no-print mx-auto mt-4 max-w-[1120px] text-xs text-[#647B7D]">The QR code opens IIT's public certificate verification page. For a landscape PDF, choose Landscape in your browser's print settings.</p>
      <style>{`
        @page { size: A4 landscape; margin: 8mm; }
        @media print {
          html, body { background: #fff !important; }
          body * { visibility: hidden !important; }
          .certificate-sheet, .certificate-sheet * { visibility: visible !important; }
          .certificate-sheet { position: absolute !important; left: 0 !important; top: 0 !important; width: 100% !important; max-width: none !important; min-height: 185mm !important; height: 185mm !important; box-shadow: none !important; -webkit-print-color-adjust: exact; print-color-adjust: exact; }
          .no-print { display: none !important; }
        }
      `}</style>
    </main>
  )
}
export default CertificatePrint
