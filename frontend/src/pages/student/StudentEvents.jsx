import React from 'react'
import { Link } from 'react-router-dom'
import { useFetch } from '../../hooks/useFetch'
import { Async, Empty } from '../../components/ui/States'
import { Badge } from '../../components/ui/Form'
import { PageTitle, formatDate, money } from '../../components/portal/ui'
import { formatRange } from '../../data/events'

const notes = {
  pending: 'Waiting for an admin to review your request.',
  approved: 'Your seat is confirmed.',
  rejected: 'Your request was not accepted.',
}

const EventRow = ({ request }) => {
  const { event } = request
  return (
    <li className="rounded-2xl border border-deep/10 bg-white p-5 shadow-sm">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <h3 className="text-lg font-bold text-deep">{event.title}</h3>
          <p className="text-sm text-[#647B7D]">{formatRange(event.start, event.end)} · {event.time} · {event.place}</p>
        </div>
        <Badge value={request.status} />
      </div>
      <p className="mt-3 text-sm text-[#52666A]">
        {notes[request.status]}
        {request.status === 'approved' && event.fee > 0 && <> The fee of <b>{money(event.fee)}</b> is on your <Link to="/student/fees" className="font-bold text-brand underline">Fees</Link> page.</>}
      </p>
      {request.reviewNote && <p className="mt-2 rounded-lg bg-cloud p-3 text-sm text-deep"><b>Note:</b> {request.reviewNote}</p>}
      <p className="mt-2 text-xs text-[#647B7D]">Requested on {formatDate(request.createdAt)}</p>
    </li>
  )
}

const StudentEvents = () => {
  const state = useFetch('/api/event-registrations/mine')
  const requests = (state.data?.data || []).filter((r) => r.event)
  const joined = requests.filter((r) => r.status === 'approved')
  const others = requests.filter((r) => r.status !== 'approved')

  return (
    <>
      <PageTitle title="My events" text="Events you asked to join. An admin reviews each request." />
      <Async
        state={state}
        isEmpty={requests.length === 0}
        empty={<Empty title="No event requests yet" text="Open the Events page and press Register on an event." />}
      >
        {joined.length > 0 && (
          <section className="mb-8">
            <h2 className="mb-3 text-lg font-bold text-deep">Joined</h2>
            <ul className="space-y-4">{joined.map((r) => <EventRow key={r._id} request={r} />)}</ul>
          </section>
        )}
        {others.length > 0 && (
          <section>
            <h2 className="mb-3 text-lg font-bold text-deep">Requests</h2>
            <ul className="space-y-4">{others.map((r) => <EventRow key={r._id} request={r} />)}</ul>
          </section>
        )}
        <p className="mt-6 text-sm text-[#647B7D]">Want to join another one? <Link to="/events" className="font-bold text-brand underline">See all events</Link>.</p>
      </Async>
    </>
  )
}

export default StudentEvents
