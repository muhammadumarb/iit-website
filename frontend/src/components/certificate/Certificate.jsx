import React, { useLayoutEffect, useRef, useState } from 'react'
import { QRCodeSVG } from 'qrcode.react'
import logo from '../../assets/logo.png'

// ---------------------------------------------------------------------------
// IIT certificate: A4 landscape (297 x 210 mm = 1123 x 794 px at 96 dpi).
//
// DIRECTOR SIGNATURE: for now a light placeholder is printed above the signature line.
// When you have the real signature (transparent PNG), put it in src/assets, then:
//   import directorSignature from '../../assets/director-signature.png'
//   const DIRECTOR_SIGNATURE = directorSignature
// ---------------------------------------------------------------------------
const DIRECTOR_SIGNATURE = null

export const CERT_W = 1123
export const CERT_H = 794

const GOLD = '#C9A13B'
const NAVY = '#183D43' // same deep colour as the website navbar
const MINT = '#65D9B5'

const day = (value, opts) => {
  if (!value) return ''
  // "YYYY-MM-DD" text or an ISO date: format in UTC so the day never shifts with the time zone
  const date = new Date(/^\d{4}-\d{2}-\d{2}$/.test(value) ? `${value}T00:00:00Z` : value)
  if (Number.isNaN(date.getTime())) return ''
  return date.toLocaleDateString('en-GB', { day: 'numeric', month: 'long', year: 'numeric', timeZone: 'UTC', ...opts })
}

// "3 Months  •  1 April 2026 – 30 June 2026"
export const periodText = (cert) => {
  const range = cert.startDate && cert.endDate ? `${day(cert.startDate)} – ${day(cert.endDate)}` : ''
  return [cert.duration, range].filter(Boolean).join('   •   ')
}

export const verifyUrlFor = (number) => `${window.location.origin}/certificate/${encodeURIComponent(number)}`

const courseFontSize = (title = '') => (title.length <= 26 ? 34 : title.length <= 40 ? 28 : title.length <= 56 ? 23 : 19)

const serif = "'Cormorant Garamond', Georgia, 'Times New Roman', serif"
const display = "'Cinzel', 'Cormorant Garamond', Georgia, serif"
const script = "'Great Vibes', 'Brush Script MT', cursive"

const abs = (style) => ({ position: 'absolute', ...style })

// The certificate itself at its real size. Always wrap it in <CertificateView> to show it on a page.
export const CertificateArt = ({ cert }) => {
  const period = periodText(cert)
  const name = cert.name || 'Student Name'
  const nameSize = name.length > 30 ? 46 : name.length > 22 ? 56 : 68

  return (
    <div
      className="cert-art"
      style={{
        position: 'relative', width: CERT_W, height: CERT_H, overflow: 'hidden', color: '#1B2A33', fontFamily: serif,
        background:
          'radial-gradient(ellipse at 18% 38%, rgba(176,184,190,.20), transparent 42%), radial-gradient(ellipse at 82% 62%, rgba(176,184,190,.18), transparent 46%), radial-gradient(ellipse at 50% 105%, rgba(201,161,59,.10), transparent 55%), #FBFBF8',
      }}
    >
      {/* Header, gold arc, marble veins and frame */}
      <svg width={CERT_W} height={CERT_H} viewBox={`0 0 ${CERT_W} ${CERT_H}`} style={abs({ inset: 0, maxWidth: 'none' })} aria-hidden="true">
        <defs>
          <linearGradient id="certGold" x1="0" x2="1" y1="0" y2="0">
            <stop offset="0" stopColor="#9C7A24" />
            <stop offset=".25" stopColor="#E8CB73" />
            <stop offset=".5" stopColor="#B88A26" />
            <stop offset=".75" stopColor="#F0D98A" />
            <stop offset="1" stopColor="#9C7A24" />
          </linearGradient>
          <linearGradient id="certNavy" x1="0" x2="0" y1="0" y2="1">
            <stop offset="0" stopColor="#10333A" />
            <stop offset="1" stopColor={NAVY} />
          </linearGradient>
        </defs>

        <g fill="none" stroke="#9AA6AC" strokeWidth="1.2" opacity=".16">
          <path d="M120 330 C 260 420, 330 360, 470 470 S 640 560, 760 500" />
          <path d="M860 300 C 930 380, 1010 350, 1080 450" />
          <path d="M60 560 C 190 610, 250 560, 370 640" />
          <path d="M640 330 C 700 380, 790 360, 860 420 S 960 520, 1040 560" />
          <path d="M300 300 C 380 340, 440 320, 520 380" />
        </g>

        <path d={`M0 0 H${CERT_W} V236 Q${CERT_W / 2} -34 0 236 Z`} fill="url(#certNavy)" />
        <path d={`M0 236 Q${CERT_W / 2} -34 ${CERT_W} 236`} fill="none" stroke="url(#certGold)" strokeWidth="10" />
        <path d={`M0 254 Q${CERT_W / 2} -16 ${CERT_W} 254`} fill="none" stroke="url(#certGold)" strokeWidth="2" />

        <rect x="12" y="12" width={CERT_W - 24} height={CERT_H - 24} rx="6" fill="none" stroke="url(#certGold)" strokeWidth="2.5" />
        <rect x="21" y="21" width={CERT_W - 42} height={CERT_H - 42} rx="3" fill="none" stroke={NAVY} strokeOpacity=".45" strokeWidth="1" />
        {[[34, 34, 1, 1], [CERT_W - 34, 34, -1, 1], [34, CERT_H - 34, 1, -1], [CERT_W - 34, CERT_H - 34, -1, -1]].map(([x, y, sx, sy]) => (
          <path key={`${x}-${y}`} d={`M${x} ${y + 26 * sy} V${y} H${x + 26 * sx}`} fill="none" stroke="url(#certGold)" strokeWidth="3" />
        ))}
      </svg>

      {/* Brand: same logo and name as the website navbar */}
      <div style={abs({ left: 52, top: 38, display: 'flex', alignItems: 'center', gap: 14 })}>
        <div style={{ width: 62, height: 62, borderRadius: 12, border: `2px solid ${MINT}`, background: '#E9EEEE', display: 'grid', placeItems: 'center', overflow: 'hidden' }}>
          <img src={logo} alt="IIT logo" style={{ width: 54, height: 54, objectFit: 'contain' }} />
        </div>
        <div style={{ lineHeight: 1.2 }}>
          <div style={{ fontFamily: display, fontWeight: 700, fontSize: 20, color: '#fff', letterSpacing: 1 }}>Institute Of</div>
          <div style={{ fontFamily: display, fontWeight: 600, fontSize: 15, color: MINT, letterSpacing: 1 }}>Information Technology</div>
        </div>
      </div>

      <div style={abs({ right: 56, top: 44, textAlign: 'right' })}>
        <div style={{ fontFamily: display, fontSize: 10.5, letterSpacing: 3, color: '#8FD9C0' }}>CERTIFICATE NO.</div>
        <div style={{ fontFamily: display, fontWeight: 700, fontSize: 20, color: '#fff', letterSpacing: 1.5, marginTop: 2 }}>{cert.number || 'IIT-0000-000'}</div>
      </div>

      {/* Title */}
      <div style={abs({ left: 0, right: 0, top: 124, textAlign: 'center', fontFamily: display, fontWeight: 800, fontSize: 68, letterSpacing: 5, color: '#7B4510', textShadow: '0 2px 0 rgba(255,255,255,.7)' })}>CERTIFICATE</div>

      <div style={abs({ left: 0, right: 0, top: 212, display: 'flex', alignItems: 'center', justifyContent: 'center', gap: 20 })}>
        <span style={{ width: 190, height: 1.5, background: 'linear-gradient(90deg, transparent, #1B2A33)' }} />
        <span style={{ fontFamily: display, fontWeight: 600, fontSize: 16, letterSpacing: 8, color: '#4A5A62' }}>OF COMPLETION</span>
        <span style={{ width: 190, height: 1.5, background: 'linear-gradient(270deg, transparent, #1B2A33)' }} />
      </div>

      {/* Body */}
      <div style={abs({ left: 0, right: 0, top: 252, textAlign: 'center', fontStyle: 'italic', fontSize: 23, color: '#4A5A62' })}>This is to certify that</div>

      <div style={abs({ left: 60, right: 60, top: 272, textAlign: 'center', fontFamily: script, fontSize: nameSize, lineHeight: 1.25, color: '#10242C', whiteSpace: 'nowrap' })}>{name}</div>

      <div style={abs({ left: 0, right: 0, top: 352, textAlign: 'center', fontWeight: 600, fontSize: 26, letterSpacing: 1, color: '#2C3E47' })}>
        <span style={{ fontStyle: 'italic', color: '#9C7A24', marginRight: 8 }}>S/o</span>
        {cert.fatherName || 'Father Name'}
      </div>

      <div style={abs({ left: 281, width: 560, top: 394, height: 2, background: `linear-gradient(90deg, transparent, ${GOLD}, transparent)` })} />

      <div style={abs({ left: 0, right: 0, top: 408, textAlign: 'center', fontStyle: 'italic', fontSize: 22, color: '#4A5A62' })}>has successfully completed the course of</div>

      <div style={abs({ left: 120, right: 120, top: 440, textAlign: 'center', fontFamily: display, fontWeight: 700, fontSize: courseFontSize(cert.course), lineHeight: 1.2, letterSpacing: 1.5, color: NAVY, textTransform: 'uppercase' })}>
        {cert.course || 'Course Name'}
      </div>

      {period && (
        <div style={abs({ left: 0, right: 0, top: 506, display: 'flex', justifyContent: 'center' })}>
          <div style={{ display: 'flex', alignItems: 'center', gap: 14, border: `1.5px solid ${GOLD}`, borderRadius: 999, padding: '7px 26px', background: 'rgba(255,255,255,.7)' }}>
            <span style={{ fontFamily: display, fontWeight: 700, fontSize: 12.5, letterSpacing: 3, color: '#9C7A24' }}>COURSE PERIOD</span>
            <span style={{ width: 1, height: 18, background: GOLD }} />
            <span style={{ fontWeight: 700, fontSize: 21, color: '#1B2A33', whiteSpace: 'pre' }}>{period}</span>
          </div>
        </div>
      )}

      <div style={abs({ left: 120, right: 120, top: 556, textAlign: 'center', fontStyle: 'italic', fontSize: 19, lineHeight: 1.35, color: '#6A7A82', whiteSpace: 'nowrap' })}>
        Awarded in recognition of dedication, hard work and successful completion of the course.
      </div>

      {/* Director signature */}
      <div style={abs({ left: 90, width: 270, top: 610, textAlign: 'center' })}>
        <div style={{ height: 70, display: 'grid', placeItems: 'end center' }}>
          {DIRECTOR_SIGNATURE ? (
            <img src={DIRECTOR_SIGNATURE} alt="Director's signature" style={{ maxHeight: 68, maxWidth: 220, objectFit: 'contain' }} />
          ) : (
            <span style={{ fontFamily: script, fontSize: 36, lineHeight: 1, color: '#C5CED2' }}>Director Signature</span>
          )}
        </div>
        <div style={{ height: 1.5, background: NAVY, marginTop: 4 }} />
        <div style={{ fontFamily: display, fontWeight: 700, fontSize: 15, letterSpacing: 3, color: NAVY, marginTop: 8 }}>DIRECTOR</div>
        <div style={{ fontSize: 15, color: '#6A7A82', marginTop: 2 }}>Institute of Information Technology</div>
      </div>

      {/* Seal with the verification QR code */}
      <div style={abs({ left: CERT_W / 2 - 70, top: 598, width: 140, textAlign: 'center' })}>
        <div style={{ width: 140, height: 140, borderRadius: '50%', padding: 7, background: 'conic-gradient(from 20deg, #9C7A24, #F0D98A, #B88A26, #F6E7A8, #9C7A24, #E8CB73, #B88A26, #9C7A24)', boxShadow: '0 4px 12px rgba(120,90,20,.35)' }}>
          <div style={{ width: '100%', height: '100%', borderRadius: '50%', background: '#fff', border: '3px double #B88A26', display: 'grid', placeItems: 'center' }}>
            <QRCodeSVG value={verifyUrlFor(cert.number || 'IIT-0000-000')} size={86} level="M" fgColor="#10242C" bgColor="#ffffff" />
          </div>
        </div>
        <div style={{ fontFamily: display, fontSize: 10.5, letterSpacing: 2.5, color: '#6A7A82', marginTop: 5 }}>SCAN TO VERIFY</div>
      </div>

      {/* Date of issue */}
      <div style={abs({ left: 763, width: 270, top: 610, textAlign: 'center' })}>
        <div style={{ height: 70, display: 'grid', placeItems: 'end center', fontWeight: 700, fontSize: 27, color: '#1B2A33' }}>{day(cert.issued) || '—'}</div>
        <div style={{ height: 1.5, background: NAVY, marginTop: 4 }} />
        <div style={{ fontFamily: display, fontWeight: 700, fontSize: 15, letterSpacing: 3, color: NAVY, marginTop: 8 }}>DATE OF ISSUE</div>
        <div style={{ fontSize: 15, color: '#6A7A82', marginTop: 2 }}>{cert.number ? `Certificate No. ${cert.number}` : ""}</div>
      </div>
    </div>
  )
}

// Shrinks the full-size certificate to fit its container (phones, modal preview) and prints it at full size.
export const CertificateView = ({ cert, className = '' }) => {
  const ref = useRef(null)
  const [scale, setScale] = useState(1)

  useLayoutEffect(() => {
    const el = ref.current
    const update = () => setScale(Math.min(1, el.clientWidth / CERT_W))
    update()
    const observer = new ResizeObserver(update)
    observer.observe(el)
    return () => observer.disconnect()
  }, [])

  return (
    <>
      <style>{`
        @media print {
          @page { size: 297mm 210mm; margin: 0; }
          html, body, #root { background: #fff !important; min-height: 0 !important; }
          .cert-page { padding: 0 !important; margin: 0 !important; min-height: 0 !important; background: #fff !important; }
          .cert-page-inner { max-width: none !important; }
          .cert-frame { width: ${CERT_W}px !important; max-width: none !important; height: ${CERT_H - 3}px !important; box-shadow: none !important; border-radius: 0 !important; overflow: hidden !important; break-after: avoid; }
          .cert-scaler { transform: none !important; }
          .cert-art, .cert-art * { -webkit-print-color-adjust: exact; print-color-adjust: exact; }
        }
      `}</style>
      <div
        ref={ref}
        className={`cert-frame mx-auto w-full overflow-hidden rounded-lg shadow-2xl shadow-black/20 ${className}`}
        style={{ maxWidth: CERT_W, height: CERT_H * scale }}
      >
        <div className="cert-scaler" style={{ width: CERT_W, height: CERT_H, transform: `scale(${scale})`, transformOrigin: 'top left' }}>
          <CertificateArt cert={cert} />
        </div>
      </div>
    </>
  )
}
