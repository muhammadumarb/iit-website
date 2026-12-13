const mongoose = require('mongoose')

// Dates are "YYYY-MM-DD" strings, the same format the frontend uses.
const dateStr = { type: String, match: [/^\d{4}-\d{2}-\d{2}$/, 'Use the format YYYY-MM-DD'], trim: true }

const eventSchema = new mongoose.Schema({
    title: { type: String, required: [true, 'Title is required'], trim: true, maxlength: 120 },
    description: { type: String, default: '', trim: true, maxlength: 2000 },
    start: { ...dateStr, required: [true, 'Start date is required'] },
    end: dateStr, // empty means a one day event
    time: { type: String, required: [true, 'Time is required'], trim: true, maxlength: 40 },
    place: { type: String, required: [true, 'Place is required'], trim: true, maxlength: 120 },
    // upcoming / ongoing events
    seats: { type: Number, min: 0 },
    filled: { type: Number, min: 0, default: 0 },
    tag: { type: String, trim: true, default: '', maxlength: 30 }, // "Early Bird", "Free Entry" ...
    fee: { type: Number, default: 0, min: 0, max: 10000000 }, // whole rupees, 0 = free. Accepted students get a fee voucher.
    // past events
    participants: { type: Number, min: 0 },
    rating: { type: Number, min: 0, max: 5 },
    icon: { type: String, default: 'FaCode', trim: true }, // react-icons name
    image: { type: String, default: '' },
    imageFileId: { type: String, default: '', select: false },
}, { timestamps: true })

eventSchema.set('toJSON', { transform: (doc, ret) => { delete ret.imageFileId; return ret } })

module.exports = mongoose.model('event', eventSchema)
