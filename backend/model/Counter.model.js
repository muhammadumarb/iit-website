const mongoose = require('mongoose')

// A numbered tally, used to give vouchers sequential numbers (one tally per year).
const counterSchema = new mongoose.Schema({
    _id: { type: String },            // e.g. "voucher-2027"
    seq: { type: Number, default: 0 },
})

module.exports = mongoose.model('counter', counterSchema)
