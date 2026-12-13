// Date helpers. All dates in this project are "YYYY-MM-DD" text, so there is no hidden time or timezone in them.

const pad = (n) => String(n).padStart(2, '0')
const format = (year, month, day) => `${year}-${pad(month)}-${pad(day)}`
const parse = (text) => {
    const [year, month, day] = text.split('-').map(Number)
    return { year, month, day }
}
const daysInMonth = (year, month) => new Date(Date.UTC(year, month, 0)).getUTCDate() // month is 1-12

// Add whole months. If the day does not exist in the new month, use the last day of it:
// 31 Jan + 1 month = 28 Feb (29 in a leap year).
const addMonths = (text, months) => {
    const { year, month, day } = parse(text)
    const index = year * 12 + (month - 1) + months
    const newYear = Math.floor(index / 12)
    const newMonth = (index % 12) + 1
    return format(newYear, newMonth, Math.min(day, daysInMonth(newYear, newMonth)))
}

const addDays = (text, days) => {
    const { year, month, day } = parse(text)
    const date = new Date(Date.UTC(year, month - 1, day + days))
    return format(date.getUTCFullYear(), date.getUTCMonth() + 1, date.getUTCDate())
}

// Today's date in the school's timezone. A server running in UTC is 5 hours behind Pakistan,
// so without this a voucher could be created, or marked overdue, a day too early or late.
const todayString = (now = new Date(), timeZone = process.env.TIMEZONE || 'Asia/Karachi') =>
    now.toLocaleDateString('en-CA', { timeZone }) // en-CA prints YYYY-MM-DD

module.exports = { addMonths, addDays, todayString }
