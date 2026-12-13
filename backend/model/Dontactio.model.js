const mongoose = require('mongoose')

const donationSchema = new mongoose.Schema({
    donorName: { type: String, required: true, trim: true, maxlength: 80 },
    email: { type: String, required: true, lowercase: true, trim: true },
    mobile: { type: String, trim: true, default: '' },
    campaign: { type: String, default: 'Education Support', trim: true },
    amount: { type: Number, required: true, min: 1 },
    message: { type: String, default: '', trim: true, maxlength: 300 },

    paymentMethod: { type: String, enum: ['easypaisa'], default: 'easypaisa' },
    // "paid" is only ever set after the server has confirmed it with the gateway (or an admin reconciles it).
    paymentStatus: { type: String, enum: ['pending', 'paid', 'failed'], default: 'pending', index: true },
    paymentReference: { type: String, required: true, unique: true },
    transactionId: { type: String, default: null },
    failureReason: { type: String, default: '' },
    confirmedBy: { type: String, enum: ['gateway', 'admin', null], default: null },
    paidAt: { type: Date, default: null },
    user: { type: mongoose.Schema.Types.ObjectId, ref: 'users' },
}, { timestamps: true })

module.exports = mongoose.model('Donation', donationSchema)
