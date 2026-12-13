const mongoose = require('mongoose')
const Enrollment = require('../model/Enrollment.model')
const Course = require('../model/Courses.model')
const User = require('../model/User.model')
const Admission = require('../model/Addmission.model')
const Voucher = require('../model/Voucher.model')
const Counter = require('../model/Counter.model')
const { buildSchedule, vouchersDue, DUE_DAYS } = require('./fee.service')
const { todayString, addDays } = require('../utils/dates')

// FV-2027-000001, FV-2027-000002 ... The database adds 1 in one step, so two
// vouchers created at the same moment never get the same number.
const nextVoucherNumber = async (year) => {
    const counter = await Counter.findOneAndUpdate(
        { _id: `voucher-${year}` },
        { $inc: { seq: 1 } },
        { upsert: true, returnDocument: 'after', setDefaultsOnInsert: true }
    )
    return `FV-${year}-${String(counter.seq).padStart(6, '0')}`
}

// Voucher generation runs one at a time inside this server. Two runs at the same moment would both take a
// number from the counter and one of them would then lose the race, leaving a gap in the numbers.
// (Two separate servers can still race, but the database never lets a duplicate through.)
let queue = Promise.resolve()
const oneAtATime = (task) => {
    const run = queue.then(task)
    queue = run.catch(() => {})
    return run
}

// Creates the course vouchers of one student that should exist by today and are still missing.
const createDueVouchers = async (enrollment, course, user, today) => {
    const result = { created: 0, alreadyExisted: 0 }

    const schedule = buildSchedule({
        totalFee: course.totalFee,
        durationMonths: course.durationMonths,
        courseStartDate: course.startDate,
        joinedOn: todayString(enrollment.createdAt),
    })
    const due = vouchersDue(schedule, today)
    if (due.length === 0) return result

    const existing = await Voucher.find({ enrollment: enrollment._id }).select('monthNumber')
    const have = new Set(existing.map((voucher) => voucher.monthNumber))

    for (const entry of due) {
        if (have.has(entry.monthNumber)) {
            result.alreadyExisted++
            continue
        }
        try {
            await Voucher.create({
                voucherNumber: await nextVoucherNumber(entry.issueDate.slice(0, 4)),
                kind: 'course',
                student: user._id,
                enrollment: enrollment._id,
                admission: enrollment.admission?._id || enrollment.admission || null,
                course: course._id,
                studentName: enrollment.admission?.fullName || user.name,
                studentEmail: enrollment.admission?.email || user.email || '',
                studentPhone: enrollment.admission?.phone || '',
                title: course.title,
                courseCode: course.courseCode || '',
                ...entry,
            })
            result.created++
        } catch (error) {
            // another run created this month a moment ago, nothing to do
            if (error.code === 11000 && error.keyPattern?.enrollment) {
                result.alreadyExisted++
                continue
            }
            throw error
        }
    }
    return result
}

// Called when an admin accepts an admission: the first voucher is created straight away.
const generateForEnrollment = (enrollment, { today = todayString() } = {}) => oneAtATime(async () => {
    const [course, user, admission] = await Promise.all([
        Course.findById(enrollment.course),
        User.findById(enrollment.user).select('name email'),
        enrollment.admission ? Admission.findById(enrollment.admission).select('fullName email phone') : null,
    ])
    if (!course || !user) return { created: 0, alreadyExisted: 0 }
    const billingEnrollment = { ...enrollment.toObject(), admission: admission || null }
    return createDueVouchers(billingEnrollment, course, user, today)
})

// The daily job: creates every voucher that should exist by today for every active enrollment.
// It can run as often as you like. A month that already has its voucher is skipped, the database
// refuses a second one, and after the server was off for a while the missed ones are all created.
const generateDueVouchers = ({ today = todayString() } = {}) => oneAtATime(async () => {
    const total = { enrollmentsChecked: 0, created: 0, alreadyExisted: 0 }

    const enrollments = await Enrollment.find({ status: 'active' }).populate('course').populate('user', 'name email').populate('admission', 'fullName email phone')
    for (const enrollment of enrollments) {
        if (!enrollment.course || !enrollment.user) continue // course or account was deleted
        const result = await createDueVouchers(enrollment, enrollment.course, enrollment.user, today)
        total.enrollmentsChecked++
        total.created += result.created
        total.alreadyExisted += result.alreadyExisted
    }
    return total
})

// Event fee: one voucher, issued when the admin accepts the registration.
const createEventVoucher = async ({ registration, event, user, today = todayString() }) => {
    if (!(event.fee > 0)) return null
    try {
        return await Voucher.create({
            voucherNumber: await nextVoucherNumber(today.slice(0, 4)),
            kind: 'event',
            student: user._id,
            eventRegistration: registration._id,
            event: event._id,
            studentName: user.name,
            title: event.title,
            monthNumber: 1,
            totalMonths: 1,
            periodStart: event.start,
            periodEnd: event.end || event.start,
            amount: event.fee,
            issueDate: today,
            dueDate: addDays(today, DUE_DAYS),
        })
    } catch (error) {
        if (error.code === 11000) return Voucher.findOne({ eventRegistration: registration._id })
        throw error
    }
}

// When an admission or a registration stops being accepted, the student must not be chased for fees.
// Paid vouchers stay as a record, only unpaid ones are cancelled. Accepting again brings them back.
const cancelledNote = 'Cancelled because the request is no longer accepted'
const cancelUnpaid = (filter) => Voucher.updateMany({ ...filter, status: 'unpaid' }, { status: 'cancelled', note: cancelledNote })
const restoreCancelled = (filter) => Voucher.updateMany({ ...filter, status: 'cancelled' }, { status: 'unpaid', note: '' })

const cancelCourseVouchers = ({ student, course }) => cancelUnpaid({ student, course })
const restoreCourseVouchers = ({ student, course }) => restoreCancelled({ student, course })
const cancelEventVoucher = (eventRegistration) => cancelUnpaid({ eventRegistration })
const restoreEventVoucher = (eventRegistration) => restoreCancelled({ eventRegistration })

// The payment details printed on every voucher come from .env.
const paymentInstructions = () => {
    const fields = [
        ['Bank', 'PAYMENT_BANK_NAME'],
        ['Bank account title', 'PAYMENT_ACCOUNT_TITLE'],
        ['Account number', 'PAYMENT_ACCOUNT_NUMBER'],
        ['IBAN', 'PAYMENT_IBAN'],
        ['EasyPaisa account title', 'PAYMENT_EASYPAISA_TITLE'],
        ['EasyPaisa number', 'PAYMENT_EASYPAISA_NUMBER'],
    ]
    return {
        lines: fields.filter(([, name]) => process.env[name]).map(([label, name]) => ({ label, value: process.env[name] })),
        whatsappNumber: (process.env.PAYMENT_WHATSAPP_NUMBER || '').replace(/\D/g, ''),
        note: process.env.PAYMENT_NOTE || '',
    }
}

// Totals for the admin dashboard and the voucher list
const voucherTotals = async (today = todayString()) => {
    const rows = await Voucher.aggregate([
        { $match: { status: { $in: ['unpaid', 'paid'] } } },
        { $group: {
            _id: { status: '$status', overdue: { $and: [{ $eq: ['$status', 'unpaid'] }, { $lt: ['$dueDate', today] }] } },
            count: { $sum: 1 },
            amount: { $sum: '$amount' },
        } },
    ])
    const pick = (status, overdue) => rows.find((r) => r._id.status === status && r._id.overdue === overdue) || { count: 0, amount: 0 }
    const unpaid = pick('unpaid', false)
    const overdue = pick('unpaid', true)
    const paid = pick('paid', false)
    return {
        unpaidCount: unpaid.count + overdue.count,
        unpaidAmount: unpaid.amount + overdue.amount,
        overdueCount: overdue.count,
        overdueAmount: overdue.amount,
        paidCount: paid.count,
        paidAmount: paid.amount,
    }
}

module.exports = {
    nextVoucherNumber,
    generateDueVouchers,
    generateForEnrollment,
    createEventVoucher,
    cancelCourseVouchers,
    restoreCourseVouchers,
    cancelEventVoucher,
    restoreEventVoucher,
    paymentInstructions,
    voucherTotals,
    trusted: mongoose.trusted,
}
