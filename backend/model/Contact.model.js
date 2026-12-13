const mongoose = require('mongoose')

const contactSchema = new mongoose.Schema({
    name: { type: String, required: [true, 'Name is required'], trim: true, maxlength: 80 },
    email: { type: String, required: [true, 'Email is required'], trim: true, lowercase: true, maxlength: 254 },
    subject: { type: String, required: [true, 'Subject is required'], trim: true, maxlength: 150 },
    message: { type: String, required: [true, 'Message is required'], trim: true, maxlength: 500 },
    status: { type: String, enum: ['new', 'read', 'resolved'], default: 'new' },
}, { timestamps: true })

module.exports = mongoose.model('contact', contactSchema)
