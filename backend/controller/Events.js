const Model = require('../model/Events.model')
const { text, isRealDate, failIfAny } = require('../utils/validate')
const { toIconName } = require('../utils/parse')
const { saveImage, removeImage } = require('../service/storage.service')
const AppError = require('../utils/AppError')

const optionalNumber = (value, { min = 0, max = 1e6 } = {}) => {
    if (value === undefined || value === null || value === '') return undefined
    const n = Number(value)
    return Number.isFinite(n) && n >= min && n <= max ? n : NaN
}

const readEventFields = (body, { partial }) => {
    const fields = {}
    const errors = {}
    const has = (key) => body[key] !== undefined

    const required = { title: 120, time: 40, place: 120 }
    for (const [key, max] of Object.entries(required)) {
        if (!partial || has(key)) {
            fields[key] = text(body[key], max)
            if (!fields[key]) errors[key] = `${key[0].toUpperCase()}${key.slice(1)} is required`
        }
    }

    if (!partial || has('start')) {
        fields.start = text(body.start, 10)
        if (!isRealDate(fields.start)) errors.start = 'Enter a real date in the format YYYY-MM-DD'
    }
    if (has('end')) {
        fields.end = text(body.end, 10)
        if (fields.end && !isRealDate(fields.end)) errors.end = 'Enter a real date in the format YYYY-MM-DD'
    }
    if (fields.start && fields.end && fields.end < fields.start) errors.end = 'End date cannot be before the start date'

    if (has('description')) fields.description = text(body.description, 2000)
    if (has('tag')) fields.tag = text(body.tag, 30)
    if (has('fee')) {
        const fee = optionalNumber(body.fee, { max: 10000000 })
        if (Number.isNaN(fee) || !Number.isInteger(fee ?? 0)) errors.fee = 'Enter a whole amount in rupees (0 for a free event)'
        else fields.fee = fee ?? 0
    }
    if (has('icon')) fields.icon = toIconName(body.icon)

    for (const [key, opts] of [['seats', {}], ['filled', {}], ['participants', {}], ['rating', { max: 5 }]]) {
        if (!has(key)) continue
        const n = optionalNumber(body[key], opts)
        if (Number.isNaN(n)) errors[key] = `${key} must be a valid number`
        else fields[key] = n
    }
    if (fields.seats !== undefined && fields.filled !== undefined && fields.filled > fields.seats) {
        errors.filled = 'Filled seats cannot be more than total seats'
    }

    failIfAny(errors)
    return fields
}

exports.getAll = async (req, res) => {
    const data = await Model.find().sort({ start: 1 })
    res.status(200).json({ success: true, total: data.length, data })
}

exports.getOne = async (req, res) => {
    const data = await Model.findById(req.params.id)
    if (!data) throw new AppError(404, 'Event not found')
    res.status(200).json({ success: true, data })
}

exports.create = async (req, res) => {
    const fields = readEventFields(req.body, { partial: false })

    const image = await saveImage(req.upload, 'events')
    try {
        const data = await Model.create({ ...fields, image: image.url, imageFileId: image.fileId })
        res.status(201).json({ success: true, message: 'Event created', data })
    } catch (error) {
        await removeImage(image)
        throw error
    }
}

exports.update = async (req, res) => {
    const event = await Model.findById(req.params.id).select('+imageFileId')
    if (!event) throw new AppError(404, 'Event not found')

    const fields = readEventFields(req.body, { partial: true })
    // the seats rule needs the saved values when only one of the two is sent
    const seats = fields.seats ?? event.seats
    const filled = fields.filled ?? event.filled
    if (seats !== undefined && filled > seats) {
        throw new AppError(400, 'Filled seats cannot be more than total seats', { filled: 'Too many' })
    }
    event.set(fields)

    const oldImage = { url: event.image, fileId: event.imageFileId }
    const newImage = await saveImage(req.upload, 'events')
    if (newImage.url) {
        event.image = newImage.url
        event.imageFileId = newImage.fileId
    }

    try {
        await event.save()
    } catch (error) {
        await removeImage(newImage)
        throw error
    }
    if (newImage.url) await removeImage(oldImage)
    res.status(200).json({ success: true, message: 'Event updated', data: event })
}

exports.remove = async (req, res) => {
    const data = await Model.findByIdAndDelete(req.params.id).select('+imageFileId')
    if (!data) throw new AppError(404, 'Event not found')
    await removeImage({ url: data.image, fileId: data.imageFileId })
    res.status(200).json({ success: true, message: 'Event deleted' })
}
