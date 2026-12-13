const mongoose = require('mongoose')

const courseSchema = new mongoose.Schema({
    courseCode: { type: String, trim: true, uppercase: true, default: undefined, unique: true, sparse: true, maxlength: 24 },
    title: {
        type: String,
        required: [true, 'Title is required'],
        unique: true,
        trim: true,
        maxlength: 100,
    },
    description: {
        type: String,
        required: [true, 'Description is required'],
        trim: true,
        maxlength: 2000,
    },
    level: {
        type: String,
        required: [true, 'Level is required'],
        trim: true,
        maxlength: 40, // e.g. "Beginner", "Beginner to advanced"
    },
    duration: { type: String, required: [true, 'Duration is required'], trim: true, maxlength: 40 },
    icon: { type: String, default: 'FaCode', trim: true },   // react-icons name, e.g. "FaCode"
    image: { type: String, default: '' },
    imageFileId: { type: String, default: '', select: false }, // ImageKit id, needed to delete the image later
    newBadge: { type: Boolean, default: false }, // shows the NEW tag on the course card

    // Fees. The monthly voucher amount will be totalFee divided by durationMonths.
    // totalFee 0 means a free course: no vouchers are created for it.
    totalFee: { type: Number, default: 0, min: 0, max: 10000000 },     // whole rupees
    durationMonths: { type: Number, default: 0, min: 0, max: 60 },     // number of fee months
    startDate: { type: String, default: '', match: [/^(\d{4}-\d{2}-\d{2})?$/, 'Use the format YYYY-MM-DD'] },
    lessons: [{
        title: { type: String, required: true, trim: true, maxlength: 120 },
    }],
}, { timestamps: true })

// the ImageKit file id is for the server only, it is never sent to the browser
courseSchema.set('toJSON', { transform: (doc, ret) => { delete ret.imageFileId; return ret } })

module.exports = mongoose.model('courses', courseSchema)
