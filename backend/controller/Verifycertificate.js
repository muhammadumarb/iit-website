const Certificate = require('../model/Verifycertificate.model')
const Course = require('../model/Courses.model')
const User = require('../model/User.model')
const Counter = require('../model/Counter.model')
const { text, isRealDate, failIfAny, pageParams } = require('../utils/validate')
const AppError = require('../utils/AppError')

// IIT-2026-001, IIT-2026-002 ... one tally per year. The database adds 1 in one step,
// so two certificates created at the same moment never get the same number.
const nextCertificateNumber = async (year) => {
    // Numbers typed by hand earlier (e.g. IIT-2026-001) are not in the counter, so skip any that already exist.
    for (let attempt = 0; attempt < 1000; attempt++) {
        const counter = await Counter.findOneAndUpdate(
            { _id: `certificate-${year}` },
            { $inc: { seq: 1 } },
            { upsert: true, returnDocument: 'after', setDefaultsOnInsert: true }
        )
        const number = `IIT-${year}-${String(counter.seq).padStart(3, '0')}`
        if (!(await Certificate.exists({ certificateNumber: number }))) return number
    }
    throw new AppError(500, 'Could not generate a certificate number')
}

// Everything that is printed on the certificate (nothing private: no email, no ids).
const toPublic = (certificate) => ({
    number: certificate.certificateNumber,
    name: certificate.studentName,
    fatherName: certificate.fatherName || '',
    course: certificate.courseTitle,
    duration: certificate.duration || '',
    startDate: certificate.startDate || '',
    endDate: certificate.endDate || '',
    issued: certificate.issuedAt,
})
exports.toPublic = toPublic

// Public: returns only what is printed on the certificate.
exports.verifyCertificate = async (req, res) => {
    const number = text(req.params.number, 40).toUpperCase()
    if (!/^[A-Z0-9-]{4,40}$/.test(number)) throw new AppError(404, 'Certificate not found')

    const certificate = await Certificate.findOne({ certificateNumber: number })
    if (!certificate) throw new AppError(404, 'Certificate not found')

    res.status(200).json({ success: true, data: toPublic(certificate) })
}

exports.getCertificates = async (req, res) => {
    const { page, limit, skip } = pageParams(req.query)
    const [data, total] = await Promise.all([
        Certificate.find().sort({ createdAt: -1 }).skip(skip).limit(limit),
        Certificate.countDocuments(),
    ])
    res.status(200).json({ success: true, total, page, totalPages: Math.ceil(total / limit), data })
}

// Admin only. The certificate number can be left empty: the next IIT-YYYY-NNN number is used.
exports.createCertificate = async (req, res) => {
    let certificateNumber = text(req.body.certificateNumber, 40).toUpperCase()
    const studentName = text(req.body.studentName, 80)
    const fatherName = text(req.body.fatherName, 80)
    const duration = text(req.body.duration, 40)
    const startDate = text(req.body.startDate, 10)
    const endDate = text(req.body.endDate, 10)
    const issuedAt = req.body.issuedAt ? new Date(req.body.issuedAt) : new Date()

    const errors = {}
    if (certificateNumber && !/^[A-Z0-9-]{4,40}$/.test(certificateNumber)) errors.certificateNumber = 'Use 4-40 letters, numbers or dashes'
    if (studentName.length < 2) errors.studentName = 'Student name is required'
    if (fatherName.length < 2) errors.fatherName = "Father's name is required"
    if (Number.isNaN(issuedAt.getTime())) errors.issuedAt = 'Invalid date'
    if (startDate && !isRealDate(startDate)) errors.startDate = 'Invalid date'
    if (endDate && !isRealDate(endDate)) errors.endDate = 'Invalid date'
    if (startDate && endDate && !errors.startDate && !errors.endDate && endDate < startDate) errors.endDate = 'End date must be after the start date'
    failIfAny(errors)

    // The course must exist; the student link is optional.
    const course = await Course.findById(text(req.body.course, 24))
    if (!course) throw new AppError(400, 'Choose a valid course', { course: 'Choose a valid course' })

    let student
    const studentId = text(req.body.student, 24)
    if (studentId) {
        student = (await User.findById(studentId))?._id
        if (!student) throw new AppError(400, 'Student account not found', { student: 'Not found' })
    }

    if (!certificateNumber) certificateNumber = await nextCertificateNumber(issuedAt.getUTCFullYear())

    // Tell the admin clearly, next to the field, when the number is taken.
    if (await Certificate.exists({ certificateNumber })) {
        const message = `Certificate number ${certificateNumber} is already used by another certificate. Use a different number or leave it empty.`
        throw new AppError(409, message, { certificateNumber: message })
    }

    const data = await Certificate.create({
        certificateNumber, studentName, fatherName, issuedAt, student, course: course._id, courseTitle: course.title,
        duration: duration || course.duration, startDate, endDate,
    })
    res.status(201).json({ success: true, message: 'Certificate created', data })
}

exports.deleteCertificate = async (req, res) => {
    const data = await Certificate.findByIdAndDelete(req.params.id)
    if (!data) throw new AppError(404, 'Certificate not found')
    res.status(200).json({ success: true, message: 'Certificate deleted' })
}
