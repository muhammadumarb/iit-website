const mongoose = require('mongoose')

const certificateSchema = new mongoose.Schema({
    certificateNumber: { type: String, required: true, unique: true, uppercase: true, trim: true },
    studentName: { type: String, required: true, trim: true },
    fatherName: { type: String, trim: true, default: '' },          // printed as "S/o ..." under the student name
    student: { type: mongoose.Schema.Types.ObjectId, ref: 'users' },
    course: { type: mongoose.Schema.Types.ObjectId, ref: 'courses' },
    courseTitle: { type: String, required: true, trim: true }, // kept even if the course is deleted later
    duration: { type: String, trim: true, default: '', maxlength: 40 }, // e.g. "3 Months"
    startDate: { type: String, default: '' },                      // "YYYY-MM-DD" or empty
    endDate: { type: String, default: '' },                        // "YYYY-MM-DD" or empty
    issuedAt: { type: Date, required: true, default: Date.now },
}, { timestamps: true })

module.exports = mongoose.model('certificate', certificateSchema)
