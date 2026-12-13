
import React from 'react'
import {
  FaRegCalendarAlt,
  FaRegClock,
  FaMapMarkerAlt,
  FaUsers,
  FaStar,
} from 'react-icons/fa'

import {
  getStatus,
  dayOf,
  monthOf,
  formatRange,
} from '../../data/events'

import { getIcon } from '../../lib/icons'
import { assetUrl } from '../../lib/api'

// Event status colors
const badgeColor = {
  ongoing: 'bg-[#269079] text-white',
  upcoming: 'bg-[#F2C14E] text-[#183D43]',
  past: 'bg-white/90 text-[#183D43]',
}

const badgeName = {
  ongoing: 'Ongoing',
  upcoming: 'Upcoming',
  past: 'Completed',
}

// Reusable styles
const metaRow = 'flex items-center gap-2.5 min-w-0'
const metaIcon = 'shrink-0 text-[#269079]'

// Registration request status
const requestLabel = {
  pending: {
    text: 'Request sent',
    style: 'bg-[#F2C14E]/25 text-[#8a6a10]',
  },
  approved: {
    text: "You're in",
    style: 'bg-[#269079]/15 text-[#207C68]',
  },
  rejected: {
    text: 'Not accepted',
    style: 'bg-[#183D43]/10 text-[#647B7D]',
  },
}

const EventCard = ({
  event,
  show,
  delay = 0,
  request,
  onRegister,
}) => {
  const status = getStatus(event)
  const isPast = status === 'past'
  const Icon = getIcon(event.icon)

  // Seat availability
  const hasSeats = event.seats > 0
  const filled = event.filled || 0
  const full = hasSeats && filled >= event.seats

  const remainingSeats = Math.max(0, event.seats - filled)

  const percent = hasSeats
    ? Math.min(100, Math.round((filled / event.seats) * 100))
    : 0

  return (
    <article
      style={{ animationDelay: `${delay}ms` }}
      className={`group flex h-full min-w-0 flex-col overflow-hidden rounded-[20px] border border-[#183D43]/10 bg-white shadow-lg shadow-[#183D43]/5 transition-all duration-300 hover:-translate-y-1.5 hover:border-[#269079]/50 hover:shadow-2xl hover:shadow-[#183D43]/20 ${
        show ? 'card-in' : 'opacity-0'
      }`}
    >

      {/* EVENT IMAGE */}
      <div className="relative aspect-[16/9] w-full shrink-0 overflow-hidden bg-gradient-to-br from-[#183D43] to-[#269079]">

        {event.image ? (
          <img
            src={assetUrl(event.image)}
            alt={event.title}
            loading="lazy"
            className={`absolute inset-0 h-full w-full object-contain object-center transition-transform duration-500 group-hover:scale-[1.03] ${
              isPast
                ? 'grayscale-[.55] group-hover:grayscale-0'
                : ''
            }`}
          />
        ) : (
          <>
            <div
              aria-hidden="true"
              className="absolute inset-0 bg-[radial-gradient(circle_at_80%_20%,rgba(101,217,181,0.35),transparent_55%)]"
            />

            <Icon className="relative text-5xl text-white drop-shadow-lg transition-transform duration-500 group-hover:-rotate-3 group-hover:scale-110" />
          </>
        )}

        {/* STATUS BADGE */}
        <span
          className={`absolute left-3 top-3 inline-flex items-center gap-1.5 rounded-full px-3 py-1 text-xs font-extrabold tracking-wide shadow-sm ${badgeColor[status]}`}
        >
          {status === 'ongoing' && (
            <span className="h-1.5 w-1.5 animate-pulse rounded-full bg-white" />
          )}

          {event.tag || badgeName[status]}
        </span>

        {/* RATING */}
        {isPast && event.rating && (
          <span className="absolute right-3 top-3 inline-flex items-center gap-1 rounded-full bg-[#F2C14E] px-2.5 py-1 text-xs font-extrabold text-[#183D43] shadow-sm">
            <FaStar size={10} />
            {event.rating}
          </span>
        )}

        {/* EVENT DATE */}
        <div className="absolute bottom-3 left-3 min-w-[54px] rounded-xl bg-white px-3 py-1.5 text-center shadow-lg">
          <p className="font-['Fraunces',serif] text-2xl font-semibold leading-none text-[#183D43]">
            {dayOf(event.start)}
          </p>

          <p className="mt-0.5 text-[11px] font-bold uppercase tracking-wider text-[#269079]">
            {monthOf(event.start)}
          </p>
        </div>

      </div>

      {/* EVENT DETAILS */}
      <div className="flex flex-1 flex-col px-4 pb-5 pt-4 sm:px-5">

        {/* TITLE */}
        <h3 className="line-clamp-2 min-h-[3.25rem] text-lg font-bold leading-snug text-[#183D43]">
          {event.title}
        </h3>

        {/* EVENT INFORMATION */}
        <ul className="mt-3 space-y-2 text-sm text-[#52666A]">

          <li className={metaRow}>
            <FaRegCalendarAlt className={metaIcon} />
            <span>{formatRange(event.start, event.end)}</span>
          </li>

          <li className={metaRow}>
            <FaRegClock className={metaIcon} />
            <span>{event.time}</span>
          </li>

          <li className={metaRow}>
            <FaMapMarkerAlt className={metaIcon} />
            <span className="truncate">{event.place}</span>
          </li>

        </ul>

        {/* SEAT PROGRESS */}
        {status === 'ongoing' && hasSeats && (
          <div className="mt-4">

            <div className="mb-1.5 flex justify-between text-xs font-semibold text-[#647B7D]">
              <span>
                {filled}/{event.seats} seats filled
              </span>
              <span>{percent}%</span>
            </div>

            <div className="h-1.5 overflow-hidden rounded-full bg-[#183D43]/10">
              <div
                className="h-full rounded-full bg-[#269079] transition-all duration-700"
                style={{
                  width: show ? `${percent}%` : '0%',
                }}
              />
            </div>

          </div>
        )}

        {/* FOOTER */}
        <div className="mt-auto mt-5 flex flex-wrap items-center justify-between gap-3 border-t border-[#183D43]/10 pt-4">

          {isPast ? (

            <span className="flex items-center gap-2 text-sm font-semibold text-[#647B7D]">
              <FaUsers className="text-[#269079]" />
              {event.participants ?? 0} participants
            </span>

          ) : (

            <>

              {/* SEATS AND FEE */}
              <span className="flex min-w-0 flex-col text-sm font-semibold text-[#647B7D]">

                <span className="flex items-center gap-2">
                  <FaUsers className="shrink-0 text-[#269079]" />

                  <span>
                    {!hasSeats
                      ? 'Open to all'
                      : status === 'ongoing'
                        ? `${remainingSeats} left`
                        : `${remainingSeats} seats available`}
                  </span>
                </span>

                <span className="mt-0.5 pl-6 text-xs">
                  {event.fee > 0
                    ? `Fee: Rs. ${event.fee.toLocaleString()}`
                    : 'Free'}
                </span>

              </span>

              {/* REGISTRATION STATUS */}
              {request && requestLabel[request] ? (

                <span
                  className={`rounded-xl px-3 py-2.5 text-center text-sm font-bold sm:px-5 ${requestLabel[request].style}`}
                >
                  {requestLabel[request].text}
                </span>

              ) : full ? (

                <span className="rounded-xl bg-[#183D43]/10 px-4 py-2.5 text-sm font-bold text-[#647B7D]">
                  Seats Full
                </span>

              ) : (

                <button
                  type="button"
                  onClick={() => onRegister?.(event)}
                  className={`rounded-xl px-4 py-2.5 text-sm font-bold text-white transition duration-300 hover:-translate-y-0.5 ${
                    status === 'ongoing'
                      ? 'bg-[#269079] hover:bg-[#207C68]'
                      : 'bg-[#183D43] hover:bg-[#269079]'
                  }`}
                >
                  {status === 'ongoing' ? 'Join Now' : 'Register'}
                </button>

              )}

            </>

          )}

        </div>

      </div>

    </article>
  )
}

export default EventCard
