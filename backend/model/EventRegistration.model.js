const mongoose = require('mongoose')

// A student's request to join an event. When an admin accepts it, the seat is taken
// and, if the event has a fee, a fee voucher is created.
const eventRegistrationSchema = new mongoose.Schema({
    user: { type: mongoose.Schema.Types.ObjectId, ref: 'users', required: true },
    event: { type: mongoose.Schema.Types.ObjectId, ref: 'event', required: true },
    status: { type: String, enum: ['pending', 'approved', 'rejected'], default: 'pending' },
    reviewNote: { type: String, default: '', trim: true },
    reviewedBy: { type: mongoose.Schema.Types.ObjectId, ref: 'users' },
    reviewedAt: Date,
}, { timestamps: true })

eventRegistrationSchema.index({ user: 1, event: 1 }, { unique: true })

module.exports = mongoose.model('eventregistration', eventRegistrationSchema)
