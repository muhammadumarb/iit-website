import React from 'react'
import { Link } from 'react-router-dom'
import { FaAward } from 'react-icons/fa'
import { useFetch } from '../../hooks/useFetch'
import { Async, Empty } from '../../components/ui/States'
import { PageTitle, formatDate } from '../../components/portal/ui'
import { periodText } from '../../components/certificate/Certificate'

const StudentCertificates = () => {
  const state = useFetch('/api/student/certificates')
  const list = state.data?.data || []

  return (
    <>
      <PageTitle title="Certificates" text="Certificates issued to you by IIT. Open one to print it or save it as a PDF." />
      <Async state={state} isEmpty={list.length === 0} empty={<Empty title="No certificates yet" text="When you complete a course, the institute will issue your certificate and it will appear here." />}>
        <ul className="grid gap-4 md:grid-cols-2">
          {list.map((c) => (
            <li key={c._id} className="overflow-hidden rounded-2xl border border-deep/10 bg-white shadow-sm">
              <div className="h-1.5 bg-gradient-to-r from-[#183D43] via-[#C9A13B] to-[#183D43]" />
              <div className="p-5">
                <div className="flex items-start gap-4">
                  <span className="grid h-12 w-12 shrink-0 place-items-center rounded-xl bg-mint text-xl text-brand"><FaAward /></span>
                  <div className="min-w-0">
                    <p className="font-mono text-sm font-bold text-brand">{c.number}</p>
                    <h3 className="mt-0.5 text-lg font-bold text-deep">{c.course}</h3>
                    {periodText(c) && <p className="mt-1 text-sm text-[#647B7D]">{periodText(c).replace(/ {3}•  {3}/, ' · ')}</p>}
                    <p className="mt-1 text-sm text-[#647B7D]">Issued {formatDate(c.issued)}</p>
                  </div>
                </div>
                <Link to={`/certificate/${encodeURIComponent(c.number)}`} className="mt-4 inline-flex rounded-lg bg-brand px-5 py-2.5 text-sm font-bold text-white hover:bg-[#207C68]">View / Download</Link>
              </div>
            </li>
          ))}
        </ul>
      </Async>
    </>
  )
}

export default StudentCertificates
