const Voucher = require('../model/Voucher.model')
const { text, pageParams } = require('../utils/validate')
const { todayString } = require('../utils/dates')
const { trusted, generateDueVouchers, paymentInstructions, voucherTotals } = require('../service/voucher.service')
const AppError = require('../utils/AppError')

const PAYMENT_METHODS = ['bank', 'cash', 'easypaisa', 'other']

const getOwnedUnpaidVoucher = async (id, studentId) => {
    const voucher = await Voucher.findOne({ _id: id, student: studentId, status: 'unpaid' })
    if (!voucher) {
        const exists = await Voucher.exists({ _id: id, student: studentId })
        if (!exists) throw new AppError(404, 'Voucher not found')
        throw new AppError(409, 'Only an unpaid voucher can be updated')
    }
    return voucher
}

// ---------------- student ----------------

// GET /api/vouchers/mine
exports.getMyVouchers = async (req, res) => {
    const vouchers = await Voucher.find({ student: req.user._id, status: trusted({ $ne: 'cancelled' }) })
        .sort({ issueDate: -1, monthNumber: -1 })

    const unpaid = vouchers.filter((v) => v.status === 'unpaid')
    const overdue = unpaid.filter((v) => v.isOverdue)
    const awaitingVerification = unpaid.filter((v) => v.paymentSubmissionStatus === 'submitted')
    const sum = (list) => list.reduce((total, v) => total + v.amount, 0)

    res.status(200).json({
        success: true,
        summary: { unpaidCount: unpaid.length, unpaidAmount: sum(unpaid), overdueCount: overdue.length, overdueAmount: sum(overdue), awaitingVerificationCount: awaitingVerification.length },
        data: vouchers,
    })
}

// GET /api/vouchers/:id   (the student it belongs to, or an admin)
exports.getVoucher = async (req, res) => {
    const voucher = await Voucher.findById(req.params.id)
    // 404 (not 403) for someone else's voucher, so ids can not be probed
    if (!voucher || (req.user.role !== 'admin' && String(voucher.student) !== String(req.user._id))) {
        throw new AppError(404, 'Voucher not found')
    }
    res.status(200).json({ success: true, data: voucher, payment: paymentInstructions() })
}


// PATCH /api/vouchers/:id/receipt-submitted
// The screenshot is sent to WhatsApp outside this website. This endpoint records the student's confirmation.
exports.submitReceipt = async (req, res) => {
    const receiptReference = text(req.body.receiptReference, 60)
    const voucher = await getOwnedUnpaidVoucher(req.params.id, req.user._id)

    if (voucher.paymentSubmissionStatus === 'verified') {
        throw new AppError(409, 'This payment has already been verified')
    }

    voucher.paymentSubmissionStatus = 'submitted'
    voucher.paymentSubmittedAt = new Date()
    if (receiptReference) voucher.receiptReference = receiptReference
    await voucher.save()

    res.status(200).json({
        success: true,
        message: 'Screenshot submission recorded. The office will verify your payment.',
        data: voucher,
    })
}

// ---------------- admin ----------------

// GET /api/vouchers?status=unpaid|overdue|paid|cancelled&search=&page=
exports.getAllVouchers = async (req, res) => {
    const { page, limit, skip } = pageParams(req.query)
    const today = todayString()
    const filter = {}

    const status = typeof req.query.status === 'string' ? req.query.status : ''
    if (['unpaid', 'paid', 'cancelled'].includes(status)) filter.status = status
    if (status === 'overdue') {
        filter.status = 'unpaid'
        filter.dueDate = trusted({ $lt: today })
    }

    const search = text(typeof req.query.search === 'string' ? req.query.search : '', 60)
    if (search) {
        const pattern = new RegExp(search.replace(/[.*+?^${}()|[\]\\]/g, '\\$&'), 'i')
        filter.$or = [{ voucherNumber: pattern }, { studentName: pattern }, { title: pattern }]
    }

    const [data, total, totals] = await Promise.all([
        Voucher.find(filter).sort({ issueDate: -1, voucherNumber: -1 }).skip(skip).limit(limit),
        Voucher.countDocuments(filter),
        voucherTotals(today),
    ])
    res.status(200).json({ success: true, total, page, totalPages: Math.ceil(total / limit), totals, data })
}

// PATCH /api/vouchers/:id/pay   { paymentMethod, receiptReference, note }
exports.markPaid = async (req, res) => {
    const paymentMethod = text(req.body.paymentMethod, 20)
    const receiptReference = text(req.body.receiptReference, 60)
    const note = text(req.body.note, 300)

    const errors = {}
    if (!PAYMENT_METHODS.includes(paymentMethod)) errors.paymentMethod = 'Choose how the fee was paid'
    // for bank and Easypaisa there is always a slip or a transaction number to write down
    if (paymentMethod && paymentMethod !== 'cash' && !receiptReference) errors.receiptReference = 'Enter the slip or transaction number'
    if (Object.keys(errors).length) throw new AppError(400, 'Please fix the highlighted fields', errors)

    const current = await Voucher.findById(req.params.id)
    if (!current) throw new AppError(404, 'Voucher not found')
    if (current.status !== 'unpaid') throw new AppError(409, 'Only an unpaid voucher can be marked as paid')
    if (paymentMethod !== 'cash' && current.paymentSubmissionStatus !== 'submitted') {
        throw new AppError(409, 'The student must confirm that the payment screenshot was sent before bank or EasyPaisa verification')
    }
    // The filter says still unpaid, so two admins cannot both verify the same voucher.
    const voucher = await Voucher.findOneAndUpdate(
        { _id: req.params.id, status: 'unpaid' },
        { status: 'paid', paymentSubmissionStatus: 'verified', paidAt: new Date(), paymentMethod, receiptReference: receiptReference || current.receiptReference, note, markedPaidBy: req.user._id },
        { returnDocument: 'after' }
    )
    if (!voucher) {
        const exists = await Voucher.exists({ _id: req.params.id })
        if (!exists) throw new AppError(404, 'Voucher not found')
        throw new AppError(409, 'Only an unpaid voucher can be marked as paid')
    }
    res.status(200).json({ success: true, message: 'Voucher marked as paid', data: voucher })
}

// PATCH /api/vouchers/:id/request-resubmission   (admin asks the student to send the receipt again)
exports.requestResubmission = async (req, res) => {
    const note = text(req.body.note, 300)
    const voucher = await Voucher.findOneAndUpdate(
        { _id: req.params.id, status: 'unpaid', paymentSubmissionStatus: 'submitted' },
        { paymentSubmissionStatus: 'needs_resubmission', paymentSubmittedAt: null, note },
        { returnDocument: 'after' }
    )
    if (!voucher) {
        const exists = await Voucher.exists({ _id: req.params.id })
        if (!exists) throw new AppError(404, 'Voucher not found')
        throw new AppError(409, 'Only a submitted, unpaid receipt can be returned for resubmission')
    }
    res.status(200).json({ success: true, message: 'Receipt marked for resubmission', data: voucher })
}

// PATCH /api/vouchers/:id/unpay   (undo a mistake)
exports.markUnpaid = async (req, res) => {
    const voucher = await Voucher.findOneAndUpdate(
        { _id: req.params.id, status: 'paid' },
        { status: 'unpaid', paymentSubmissionStatus: 'needs_resubmission', paidAt: null, paymentMethod: null, receiptReference: '', paymentSubmittedAt: null, markedPaidBy: null },
        { returnDocument: 'after' }
    )
    if (!voucher) {
        const exists = await Voucher.exists({ _id: req.params.id })
        if (!exists) throw new AppError(404, 'Voucher not found')
        throw new AppError(409, 'Only a paid voucher can be set back to unpaid')
    }
    res.status(200).json({ success: true, message: 'Voucher set back to unpaid', data: voucher })
}

// POST /api/vouchers/generate   ("Generate now": same safe job that runs by itself)
exports.generateNow = async (req, res) => {
    const result = await generateDueVouchers()
    res.status(200).json({
        success: true,
        message: result.created ? `${result.created} voucher(s) created` : 'Nothing to create. All vouchers are up to date.',
        data: result,
    })
}
