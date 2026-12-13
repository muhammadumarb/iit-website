const { addMonths, addDays } = require('../utils/dates')
const { isRealDate } = require('../utils/validate')

const configuredDueDays = Number(process.env.VOUCHER_DUE_DAYS || 10)
const DUE_DAYS = Number.isInteger(configuredDueDays) && configuredDueDays >= 1 && configuredDueDays <= 60 ? configuredDueDays : 10 // days after issue date

// Splits the total fee into whole-rupee monthly amounts that always add up to the total.
// Rs. 10,000 over 3 months is 3,334 + 3,333 + 3,333: the extra rupees go to the first months.
const splitFee = (totalFee, months) => {
    if (!Number.isInteger(totalFee) || !Number.isInteger(months) || months < 1 || months > 60 || totalFee < months) {
        throw new Error('Fee must be whole rupees, at least Rs. 1 per month, for 1 to 60 months')
    }
    const base = Math.floor(totalFee / months)
    const extra = totalFee % months
    return Array.from({ length: months }, (_, i) => base + (i < extra ? 1 : 0))
}

// The fee plan for one student: one entry per month.
//  - month 1 is billed on the day the admin accepted the student (joinedOn),
//  - every later month is billed on the day that month begins.
// The months start on the course start date, or on joinedOn if the course has no start date
// or the student joined after it. Each month is counted from the first day (not from the
// previous month), so a course starting on the 31st gives 31 Jan, 28 Feb, 31 Mar and never drifts.
const buildSchedule = ({ totalFee, durationMonths, courseStartDate, joinedOn }) => {
    if (!(totalFee > 0) || !(durationMonths >= 1) || totalFee < durationMonths || !isRealDate(joinedOn)) return []

    const startDate = isRealDate(courseStartDate) && courseStartDate > joinedOn ? courseStartDate : joinedOn

    return splitFee(totalFee, durationMonths).map((amount, i) => {
        const monthNumber = i + 1
        const periodStart = addMonths(startDate, i)
        const issueDate = monthNumber === 1 ? joinedOn : periodStart
        return {
            monthNumber,
            totalMonths: durationMonths,
            amount,
            periodStart,
            periodEnd: addDays(addMonths(startDate, monthNumber), -1),
            issueDate,
            dueDate: addDays(issueDate, DUE_DAYS),
        }
    })
}

// The vouchers that should exist by today (dates are YYYY-MM-DD text, so they compare as text).
const vouchersDue = (schedule, today) => schedule.filter((entry) => entry.issueDate <= today)

module.exports = { DUE_DAYS, splitFee, buildSchedule, vouchersDue }
