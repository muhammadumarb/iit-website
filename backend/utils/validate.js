const AppError = require('./AppError')

// Only plain strings count. Objects like { $ne: "" } become an empty string.
const text = (value, max = 200) => {
    if (typeof value !== 'string') return ''
    return value.replace(/[\u0000-\u0008\u000B\u000C\u000E-\u001F\u007F]/g, '').trim().slice(0, max)
}

const isEmail = (value) => /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(value) && value.length <= 254

// Pakistani mobile: 03XXXXXXXXX or +923XXXXXXXXX
const normalizePhone = (value) => {
    const digits = value.replace(/[\s-]/g, '')
    const match = digits.match(/^(?:\+92|0092|0)?(3\d{9})$/)
    return match ? `0${match[1]}` : null
}

// "YYYY-MM-DD" that is a real calendar day. new Date('2026-02-30') quietly becomes 2 March, so check by hand.
const isRealDate = (value) => {
    if (typeof value !== 'string' || !/^\d{4}-\d{2}-\d{2}$/.test(value)) return false
    const [year, month, day] = value.split('-').map(Number)
    const date = new Date(Date.UTC(year, month - 1, day))
    return date.getUTCFullYear() === year && date.getUTCMonth() === month - 1 && date.getUTCDate() === day
}

const isStrongPassword = (value) =>
    typeof value === 'string' && value.length >= 8 && value.length <= 72 &&
    /[a-z]/i.test(value) && /\d/.test(value)

// Collect field errors, then throw them all at once.
const failIfAny = (errors) => {
    if (Object.keys(errors).length > 0) throw new AppError(400, 'Please fix the highlighted fields', errors)
}

const pageParams = (query, defaultLimit = 20) => {
    const page = Math.max(parseInt(query.page, 10) || 1, 1)
    const limit = Math.min(Math.max(parseInt(query.limit, 10) || defaultLimit, 1), 100)
    return { page, limit, skip: (page - 1) * limit }
}

module.exports = { text, isEmail, isRealDate, normalizePhone, isStrongPassword, failIfAny, pageParams }
