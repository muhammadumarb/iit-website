// Helpers for the events pages. The events themselves come from the API (/api/events).
// Dates are always "YYYY-MM-DD" strings.

// "2026-05-01" ko local waqt mein parhte hain, taake tareekh ek din aage peeche na ho
const toDate = (s) => new Date(s + 'T00:00:00')

// Aaj ki tareekh ke hisaab se status
export const getStatus = (event) => {
  const today = new Date()
  today.setHours(0, 0, 0, 0)

  const start = toDate(event.start)
  const end = toDate(event.end || event.start)

  if (today < start) return 'upcoming'
  if (today > end) return 'past'
  return 'ongoing'
}

export const dayOf = (s) => toDate(s).getDate()
export const monthOf = (s) => toDate(s).toLocaleDateString('en-GB', { month: 'short' })

// "1 May – 15 May 2026" ya ek din ka ho to "10 Jul 2026"
export const formatRange = (start, end) => {
  const a = toDate(start)
  const b = toDate(end || start)
  const short = { day: 'numeric', month: 'short' }

  if (!end || end === start) {
    return a.toLocaleDateString('en-GB', { ...short, year: 'numeric' })
  }
  return `${a.toLocaleDateString('en-GB', short)} – ${b.toLocaleDateString('en-GB', { ...short, year: 'numeric' })}`
}