const mongoose = require('mongoose')

const admissionSchema = new mongoose.Schema({
    // the account that applied (used to show the status and to create the enrollment)
    user: { type: mongoose.Schema.Types.ObjectId, ref: 'users', required: true },

    fullName: { type: String, required: true, trim: true },
    fatherName: { type: String, required: true, trim: true },
    email: { type: String, required: true, trim: true, lowercase: true },
    phone: { type: String, required: true, trim: true },

    // The picture is personal data, so it lives in the database and is only sent to admins.
    // (A file on disk would also be lost on hosting with a temporary disk.)
    photo: { type: Buffer, select: false },
    photoType: { type: String, select: false },
    hasPicture: { type: Boolean, default: false },

    course: { type: mongoose.Schema.Types.ObjectId, ref: 'courses', required: true },
    classMode: { type: String, enum: ['Online', 'Physical'], required: true },
    branch: { type: String, required: true },
    additionalInformation: { type: String, default: '', trim: true },

    // set by admins only
    paymentStatus: { type: String, enum: ['pending', 'paid', 'rejected'], default: 'pending' },
    admissionStatus: { type: String, enum: ['pending', 'approved', 'rejected'], default: 'pending' },
    reviewNote: { type: String, default: '', trim: true },
    reviewedBy: { type: mongoose.Schema.Types.ObjectId, ref: 'users' },
    reviewedAt: Date,
}, { timestamps: true })

// One application per person per course
admissionSchema.index({ user: 1, course: 1 }, { unique: true })

// Applications made before these fields were removed may still have them in the database.
// They are never sent out any more.
const removedFields = ['cnic', 'dateOfBirth', 'qualification', 'address']
admissionSchema.set('toJSON', { transform: (doc, ret) => { removedFields.forEach((name) => delete ret[name]); return ret } })

module.exports = mongoose.model('Admission', admissionSchema)
