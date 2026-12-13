const mongoose = require('mongoose')
const { todayString } = require('../utils/dates')

const DATE = /^\d{4}-\d{2}-\d{2}$/ // dates are "YYYY-MM-DD" text, like on events and courses
const { ObjectId } = mongoose.Schema.Types

const isCourse = function () { return this.kind === 'course' }
const isEvent = function () { return this.kind === 'event' }

// A fee voucher is either one month of a course fee, or the fee of an event.
const voucherSchema = new mongoose.Schema({
    voucherNumber: { type: String, required: true, unique: true }, // FV-2027-000123
    kind: { type: String, enum: ['course', 'event'], default: 'course' },

    student: { type: ObjectId, ref: 'users', required: true, index: true },
    enrollment: { type: ObjectId, ref: 'enrollment', required: isCourse },
    admission: { type: ObjectId, ref: 'Admission', default: null },
    course: { type: ObjectId, ref: 'courses', required: isCourse },
    eventRegistration: { type: ObjectId, ref: 'eventregistration', required: isEvent },
    event: { type: ObjectId, ref: 'event', required: isEvent },

    // Copies taken when the voucher is issued. A voucher is a money document, so it must not
    // change if the course is renamed, the fee is edited or the student changes their name.
    studentName: { type: String, required: true, trim: true },
    studentEmail: { type: String, trim: true, lowercase: true, default: '' },
    studentPhone: { type: String, trim: true, default: '' },
    title: { type: String, required: true, trim: true }, // course or event title
    courseCode: { type: String, trim: true, default: '' }, // copied at issue time; blank for events/legacy courses

    // For a course: "month 2 of 3". An event is always 1 of 1.
    monthNumber: { type: Number, required: true, min: 1, max: 60 },
    totalMonths: { type: Number, required: true, min: 1, max: 60 },
    periodStart: { type: String, required: true, match: DATE },
    periodEnd: { type: String, required: true, match: DATE },

    amount: { type: Number, required: true, min: 1 }, // whole rupees
    issueDate: { type: String, required: true, match: DATE },
    dueDate: { type: String, required: true, match: DATE },

    // "overdue" is not stored: it is worked out from dueDate (see isOverdue below)
    status: { type: String, enum: ['unpaid', 'paid', 'cancelled'], default: 'unpaid', index: true },

    // filled in by the admin when the student has paid by hand
    paidAt: { type: Date, default: null },
    paymentMethod: { type: String, enum: ['bank', 'cash', 'easypaisa', 'other', null], default: null },
    receiptReference: { type: String, trim: true, maxlength: 60, default: '' },
    // Student confirms that the receipt screenshot was sent to the configured WhatsApp number.
    // This is not proof of payment; only an admin can verify and mark the voucher paid.
    paymentSubmissionStatus: { type: String, enum: ['not_submitted', 'submitted', 'needs_resubmission', 'verified'], default: 'not_submitted', index: true },
    paymentSubmittedAt: { type: Date, default: null },
    markedPaidBy: { type: ObjectId, ref: 'users', default: null },
    note: { type: String, trim: true, maxlength: 300, default: '' },
}, { timestamps: true })

// A month of an enrollment, and an event registration, can each have only one voucher,
// even if two requests try to create it at the same moment.
voucherSchema.index({ enrollment: 1, monthNumber: 1 }, { unique: true, partialFilterExpression: { enrollment: { $exists: true } } })
voucherSchema.index({ eventRegistration: 1 }, { unique: true, partialFilterExpression: { eventRegistration: { $exists: true } } })

voucherSchema.virtual('isOverdue').get(function () {
    return this.status === 'unpaid' && this.dueDate < todayString()
})
voucherSchema.set('toJSON', { virtuals: true })

module.exports = mongoose.model('voucher', voucherSchema)
