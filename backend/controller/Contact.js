const contactModel = require('../model/Contact.model')
const { text, isEmail, failIfAny, pageParams } = require('../utils/validate')
const AppError = require('../utils/AppError')

const STATUSES = ['new', 'read', 'resolved']

// POST /api/contact  (public form)
exports.createContact = async (req, res) => {
    const name = text(req.body.name, 80)
    const email = text(req.body.email, 254).toLowerCase()
    const subject = text(req.body.subject, 150)
    const message = text(req.body.message, 500)

    const errors = {}
    if (name.length < 2) errors.name = 'Please enter your name'
    if (!isEmail(email)) errors.email = 'Please enter a valid email'
    if (subject.length < 3) errors.subject = 'Please add a short subject'
    if (message.length < 10) errors.message = 'Message should be at least 10 characters'
    failIfAny(errors)

    await contactModel.create({ name, email, subject, message })
    res.status(201).json({ success: true, message: 'Your message has been sent successfully' })
}

// GET /api/contact  (admin)
exports.getAllContacts = async (req, res) => {
    const { page, limit, skip } = pageParams(req.query, 10)
    const filter = STATUSES.includes(req.query.status) ? { status: req.query.status } : {}

    const [data, total, unread] = await Promise.all([
        contactModel.find(filter).sort({ createdAt: -1 }).skip(skip).limit(limit),
        contactModel.countDocuments(filter),
        contactModel.countDocuments({ status: 'new' }),
    ])
    res.status(200).json({ success: true, total, unread, page, totalPages: Math.ceil(total / limit), data })
}

exports.getContactById = async (req, res) => {
    const contact = await contactModel.findById(req.params.id)
    if (!contact) throw new AppError(404, 'Message not found')
    res.status(200).json({ success: true, data: contact })
}

// PATCH /api/contact/:id/status  (admin)
exports.updateContactStatus = async (req, res) => {
    if (!STATUSES.includes(req.body.status)) throw new AppError(400, 'Invalid status')
    const contact = await contactModel.findByIdAndUpdate(req.params.id, { status: req.body.status }, { new: true })
    if (!contact) throw new AppError(404, 'Message not found')
    res.status(200).json({ success: true, message: 'Message updated', data: contact })
}

exports.deleteContact = async (req, res) => {
    const contact = await contactModel.findByIdAndDelete(req.params.id)
    if (!contact) throw new AppError(404, 'Message not found')
    res.status(200).json({ success: true, message: 'Message deleted' })
}
