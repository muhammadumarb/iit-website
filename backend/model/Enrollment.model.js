const mongoose = require('mongoose')

// Created when an admin approves an admission: the student is now enrolled in the course.
const enrollmentSchema = new mongoose.Schema({
    user: { type: mongoose.Schema.Types.ObjectId, ref: 'users', required: true, index: true },
    course: { type: mongoose.Schema.Types.ObjectId, ref: 'courses', required: true },
    admission: { type: mongoose.Schema.Types.ObjectId, ref: 'Admission' },
    status: { type: String, enum: ['active', 'cancelled'], default: 'active' },
}, { timestamps: true })

enrollmentSchema.index({ user: 1, course: 1 }, { unique: true })

module.exports = mongoose.model('enrollment', enrollmentSchema)
