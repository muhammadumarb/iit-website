const mongoose = require('mongoose')
const EventRegistration = require('../model/EventRegistration.model')
const Event = require('../model/Events.model')
const { text, pageParams } = require('../utils/validate')
const { todayString } = require('../utils/dates')
const { createEventVoucher, cancelEventVoucher, restoreEventVoucher } = require('../service/voucher.service')
const AppError = require('../utils/AppError')

const STATUSES = ['pending', 'approved', 'rejected']
const trusted = mongoose.trusted

// Takes one seat, unless the event is full. Events without a seat limit just count the people.
const takeSeat = async (event) => {
    const filter = event.seats > 0 ? { _id: event._id, filled: trusted({ $lt: event.seats }) } : { _id: event._id }
    const updated = await Event.findOneAndUpdate(filter, { $inc: { filled: 1 } })
    if (!updated) throw new AppError(409, 'This event is full')
}

const releaseSeat = (event) =>
    Event.updateOne({ _id: event._id, filled: trusted({ $gt: 0 }) }, { $inc: { filled: -1 } })

// POST /api/event-registrations   { event }   (logged in student)
exports.register = async (req, res) => {
    const eventId = text(req.body.event, 24)
    if (!mongoose.isValidObjectId(eventId)) throw new AppError(400, 'Choose an event', { event: 'Choose an event' })

    const event = await Event.findById(eventId)
    if (!event) throw new AppError(404, 'Event not found')
    if ((event.end || event.start) < todayString()) throw new AppError(400, 'This event has already finished')
    if (event.seats > 0 && event.filled >= event.seats) throw new AppError(409, 'This event is full')
    if (await EventRegistration.exists({ user: req.user._id, event: event._id })) {
        throw new AppError(409, 'You have already asked to join this event')
    }

    const registration = await EventRegistration.create({ user: req.user._id, event: event._id })
    res.status(201).json({ success: true, message: 'Your request was sent. An admin will review it.', data: registration })
}

// GET /api/event-registrations/mine
exports.getMine = async (req, res) => {
    const data = await EventRegistration.find({ user: req.user._id })
        .populate('event', 'title start end time place fee image icon')
        .select('event status reviewNote createdAt')
        .sort({ createdAt: -1 })
    res.status(200).json({ success: true, count: data.length, data })
}

// GET /api/event-registrations?status=pending&page=1   (admin)
exports.getAll = async (req, res) => {
    const { page, limit, skip } = pageParams(req.query)
    const filter = STATUSES.includes(req.query.status) ? { status: req.query.status } : {}

    const [data, total, pending] = await Promise.all([
        EventRegistration.find(filter)
            .populate('user', 'name email')
            .populate('event', 'title start end fee seats filled')
            .sort({ createdAt: -1 }).skip(skip).limit(limit),
        EventRegistration.countDocuments(filter),
        EventRegistration.countDocuments({ status: 'pending' }),
    ])
    res.status(200).json({ success: true, total, pending, page, totalPages: Math.ceil(total / limit), data })
}

// PATCH /api/event-registrations/:id/status   { status, reviewNote }   (admin)
exports.setStatus = async (req, res) => {
    const status = text(req.body.status, 20)
    if (!STATUSES.includes(status)) throw new AppError(400, 'Invalid status')

    const registration = await EventRegistration.findById(req.params.id).populate('event').populate('user', 'name')
    if (!registration) throw new AppError(404, 'Request not found')
    if (!registration.event || !registration.user) throw new AppError(409, 'The event or the account no longer exists')

    const { event, user } = registration
    const wasApproved = registration.status === 'approved'

    if (status === 'approved' && !wasApproved) await takeSeat(event)
    if (status !== 'approved' && wasApproved) await releaseSeat(event)

    registration.status = status
    if (req.body.reviewNote !== undefined) registration.reviewNote = text(req.body.reviewNote, 300)
    registration.reviewedBy = req.user._id
    registration.reviewedAt = new Date()
    await registration.save()

    if (status === 'approved') {
        await restoreEventVoucher(registration._id)
        await createEventVoucher({ registration, event, user }) // only if the event has a fee
    } else {
        await cancelEventVoucher(registration._id)
    }

    res.status(200).json({ success: true, message: 'Request updated', data: registration })
}

// DELETE /api/event-registrations/:id   (admin)
exports.remove = async (req, res) => {
    const registration = await EventRegistration.findById(req.params.id).populate('event')
    if (!registration) throw new AppError(404, 'Request not found')

    if (registration.status === 'approved' && registration.event) await releaseSeat(registration.event)
    await cancelEventVoucher(registration._id)
    await registration.deleteOne()
    res.status(200).json({ success: true, message: 'Request deleted' })
}
