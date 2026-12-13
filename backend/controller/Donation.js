const crypto = require('crypto')
const Donation = require('../model/Dontactio.model')
const payment = require('../service/payment.service')
const { text, isEmail, normalizePhone, failIfAny, pageParams } = require('../utils/validate')
const { clientOrigins } = require('../confiq/env')
const AppError = require('../utils/AppError')

const MIN_AMOUNT = 100 // PKR, same minimum as the donation form
const MAX_AMOUNT = 500000
const CAMPAIGNS = ['Education Support']
const REFERENCE_FORMAT = /^DON-[A-F0-9]{12}$/

const newReference = () => 'DON-' + crypto.randomBytes(6).toString('hex').toUpperCase()
const resultPage = (reference) => `${clientOrigins()[0]}/donate/result?ref=${encodeURIComponent(reference)}`

// The only place a donation can become "paid" automatically.
// It asks the gateway itself and checks the reference and amount. The browser is never believed.
const confirmWithGateway = async (donation) => {
    if (donation.paymentStatus === 'paid') return donation

    const result = await payment.verifyTransaction({ reference: donation.paymentReference })

    if (result.state === 'paid') {
        if (Number(result.amount) !== Number(donation.amount)) {
            console.error(`Amount mismatch for ${donation.paymentReference}: expected ${donation.amount}, gateway says ${result.amount}`)
            return (await Donation.findOneAndUpdate(
                { _id: donation._id, paymentStatus: 'pending' },
                { paymentStatus: 'failed', failureReason: 'Amount mismatch' },
                { new: true }
            )) || donation
        }
        // only moves forward from pending/failed, so a repeated callback cannot change a paid record
        return (await Donation.findOneAndUpdate(
            { _id: donation._id, paymentStatus: { $in: ['pending', 'failed'] } },
            { paymentStatus: 'paid', transactionId: result.transactionId, paidAt: new Date(), confirmedBy: 'gateway', failureReason: '' },
            { new: true }
        )) || donation
    }

    if (result.state === 'failed') {
        return (await Donation.findOneAndUpdate(
            { _id: donation._id, paymentStatus: 'pending' },
            { paymentStatus: 'failed', failureReason: 'Payment was declined or expired' },
            { new: true }
        )) || donation
    }

    return donation // pending or gateway unreachable: stays pending, an admin can reconcile it
}

// Tiny HTML page that posts a form to Easypay. The script is allowed by a one-time nonce.
const autoSubmitPage = ({ action, fields }, nonce) => {
    const esc = (s) => String(s).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]))
    const inputs = Object.entries(fields).map(([k, v]) => `<input type="hidden" name="${esc(k)}" value="${esc(v)}">`).join('')
    return `<!DOCTYPE html><html><body><p>Redirecting to Easypaisa...</p>` +
        `<form method="POST" action="${esc(action)}">${inputs}<noscript><button type="submit">Continue</button></noscript></form>` +
        `<script nonce="${nonce}">document.forms[0].submit()</script></body></html>`
}

// POST /api/donations/initiate
exports.initiateDonation = async (req, res) => {
    if (!payment.isConfigured()) throw new AppError(503, 'Online payments are not available right now')

    const donorName = text(req.body.donorName, 80)
    const email = text(req.body.email, 254).toLowerCase()
    const mobileInput = text(req.body.mobile, 20)
    const mobile = mobileInput ? normalizePhone(mobileInput) : ''
    const campaign = text(req.body.campaign, 60) || CAMPAIGNS[0]
    const message = text(req.body.message, 300)
    const amount = Number(req.body.amount)

    const errors = {}
    if (donorName.length < 2) errors.donorName = 'Please enter your name'
    if (!isEmail(email)) errors.email = 'Please enter a valid email'
    if (mobile === null) errors.mobile = 'Enter a valid mobile number like 03XX XXXXXXX'
    if (!CAMPAIGNS.includes(campaign)) errors.campaign = 'Unknown campaign'
    if (!Number.isFinite(amount) || !Number.isInteger(amount) || amount < MIN_AMOUNT || amount > MAX_AMOUNT) {
        errors.amount = `Amount must be a whole number between Rs. ${MIN_AMOUNT} and Rs. ${MAX_AMOUNT}`
    }
    failIfAny(errors)

    // The amount comes from the request, but the record we save is what we later check the gateway against.
    const donation = await Donation.create({
        donorName, email, mobile: mobile || '', campaign, amount, message,
        paymentReference: newReference(),
        user: req.user?._id,
    })

    res.status(201).json({
        success: true,
        reference: donation.paymentReference,
        gateway: payment.createEasypaisaPayment({
            reference: donation.paymentReference, amount: donation.amount, email, mobile: mobile || undefined,
        }),
    })
}

// GET or POST /api/donations/postback   (Easypay sends the donor's browser here)
exports.handlePostback = async (req, res) => {
    const data = { ...req.query, ...req.body }

    // Handshake: post the token back to Easypay. This changes nothing in our database.
    if (data.auth_token) {
        const token = text(String(data.auth_token), 500)
        if (!/^[\w\-.=+/]{8,500}$/.test(token)) throw new AppError(400, 'Invalid token')
        const nonce = crypto.randomBytes(16).toString('base64')
        res.set('Content-Security-Policy', `default-src 'none'; script-src 'nonce-${nonce}'; form-action https://*.easypaisa.com.pk`)
        return res.type('html').send(autoSubmitPage(payment.buildConfirmForm(token), nonce))
    }

    // Final redirect: only the reference is read from the request. Whether it was paid is decided by the gateway.
    const reference = text(String(data.orderRefNum || data.order_ref_num || ''), 30)
    if (!REFERENCE_FORMAT.test(reference)) return res.redirect(resultPage('unknown'))

    const donation = await Donation.findOne({ paymentReference: reference })
    if (!donation) return res.redirect(resultPage('unknown'))

    await confirmWithGateway(donation)
    res.redirect(resultPage(reference))
}

// POST /api/donations/ipn   (server to server notification: same rule, ask the gateway)
exports.handleIPN = async (req, res) => {
    const reference = text(String(req.body.orderRefNum || req.body.order_ref_num || ''), 30)
    if (!REFERENCE_FORMAT.test(reference)) return res.status(400).json({ received: false })

    const donation = await Donation.findOne({ paymentReference: reference })
    if (!donation) return res.status(404).json({ received: false })

    await confirmWithGateway(donation)
    res.status(200).json({ received: true })
}

// GET /api/donations/status/:reference   (the thank you page polls this)
exports.getDonationStatus = async (req, res) => {
    if (!REFERENCE_FORMAT.test(req.params.reference)) throw new AppError(404, 'Donation not found')
    let donation = await Donation.findOne({ paymentReference: req.params.reference })
    if (!donation) throw new AppError(404, 'Donation not found')

    // A donor who lands here while still pending triggers another check with the gateway.
    if (donation.paymentStatus === 'pending') donation = await confirmWithGateway(donation)

    res.status(200).json({
        success: true,
        data: { reference: donation.paymentReference, amount: donation.amount, status: donation.paymentStatus, paidAt: donation.paidAt },
    })
}

// GET /api/donations   (admin)
exports.getAllDonations = async (req, res) => {
    const { page, limit, skip } = pageParams(req.query)
    const filter = ['pending', 'paid', 'failed'].includes(req.query.status) ? { paymentStatus: req.query.status } : {}

    const [data, total, totals] = await Promise.all([
        Donation.find(filter).sort({ createdAt: -1 }).skip(skip).limit(limit),
        Donation.countDocuments(filter),
        Donation.aggregate([{ $match: { paymentStatus: 'paid' } }, { $group: { _id: null, amount: { $sum: '$amount' }, count: { $sum: 1 } } }]),
    ])

    res.status(200).json({
        success: true, total, page, totalPages: Math.ceil(total / limit),
        paidAmount: totals[0]?.amount || 0, paidCount: totals[0]?.count || 0, data,
    })
}

// PATCH /api/donations/:id/reconcile   (admin: fix a donation after checking the Easypaisa merchant portal)
exports.reconcileDonation = async (req, res) => {
    const status = text(req.body.status, 10)
    const transactionId = text(req.body.transactionId, 60)
    if (!['paid', 'failed'].includes(status)) throw new AppError(400, 'Status must be paid or failed')
    if (status === 'paid' && !transactionId) throw new AppError(400, 'Enter the Easypaisa transaction ID', { transactionId: 'Enter the Easypaisa transaction ID' })

    const donation = await Donation.findById(req.params.id)
    if (!donation) throw new AppError(404, 'Donation not found')
    if (donation.paymentStatus === 'paid') throw new AppError(409, 'This donation is already marked as paid')

    donation.paymentStatus = status
    donation.confirmedBy = 'admin'
    if (status === 'paid') {
        donation.transactionId = transactionId
        donation.paidAt = new Date()
        donation.failureReason = ''
    } else {
        donation.failureReason = text(req.body.note, 200) || 'Marked failed by admin'
    }
    await donation.save()
    res.status(200).json({ success: true, message: 'Donation updated', data: donation })
}
