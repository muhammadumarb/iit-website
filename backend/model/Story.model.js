const mongoose = require('mongoose')

const storySchema = new mongoose.Schema({
    name: { type: String, required: [true, 'Name is required'], trim: true, maxlength: 80 },
    course: { type: String, required: [true, 'Course is required'], trim: true, maxlength: 100 },
    quote: { type: String, required: [true, 'Quote is required'], trim: true, maxlength: 300 },
    photo: { type: String, default: '' },
    photoFileId: { type: String, default: '', select: false },
    isPublished: { type: Boolean, default: true },
}, { timestamps: true })

storySchema.set('toJSON', { transform: (doc, ret) => { delete ret.photoFileId; return ret } })

module.exports = mongoose.model('story', storySchema)
