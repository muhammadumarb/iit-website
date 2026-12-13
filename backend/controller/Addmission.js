const Admission = require('../model/Addmission.model')
const Course = require('../model/Courses.model')
const Enrollment = require('../model/Enrollment.model')
const Voucher = require('../model/Voucher.model')
const { text, isEmail, normalizePhone, failIfAny, pageParams } = require('../utils/validate')
const { branches } = require('../confiq/env')
const { cancelCourseVouchers, restoreCourseVouchers, generateForEnrollment } = require('../service/voucher.service')
const AppError = require('../utils/AppError')

const CLASS_MODES = ['Online', 'Physical']
const ADMISSION_STATUSES = ['pending', 'approved', 'rejected']

// Keeps the enrollment, and the fee vouchers, in step with the admin's decision.
const applyDecision = async (admission) => {
    const { user, course } = admission

    if (admission.admissionStatus === 'approved') {
        const enrollment = await Enrollment.findOneAndUpdate(
            { user, course },
            { status: 'active', admission: admission._id },
            { upsert: true, returnDocument: 'after', setDefaultsOnInsert: true }
        )
        await restoreCourseVouchers({ student: user, course })
        await generateForEnrollment(enrollment) // the first fee voucher appears right away
        return
    }

    await Enrollment.updateOne({ user, course }, { status: 'cancelled' })
    await cancelCourseVouchers({ student: user, course })
}

// GET /api/addmission/options  (for the form dropdowns)
const getOptions = (req, res) => {
    res.status(200).json({ success: true, data: { classModes: CLASS_MODES, branches: branches() } })
}

// POST /api/addmission/apply  (logged in student, multipart form)
const createAdmission = async (req, res) => {
    const fullName = text(req.body.fullName, 80)
    const fatherName = text(req.body.fatherName, 80)
    const email = text(req.body.email, 254).toLowerCase()
    const phone = normalizePhone(text(req.body.phone, 20))
    const courseId = text(req.body.course, 24)
    const classMode = text(req.body.classMode, 20)
    const branch = text(req.body.branch, 60)
    const additionalInformation = text(req.body.additionalInformation, 500)

    const errors = {}
    if (fullName.length < 2) errors.fullName = 'Please enter your name'
    if (fatherName.length < 2) errors.fatherName = "Please enter your father's name"
    if (!isEmail(email)) errors.email = 'Please enter a valid email'
    if (!phone) errors.phone = 'Enter a valid mobile number like 03XX XXXXXXX'
    if (!CLASS_MODES.includes(classMode)) errors.classMode = 'Choose Online or Physical'
    if (!branches().includes(branch)) errors.branch = 'Choose a branch from the list'
    if (!req.upload) errors.profilePicture = 'Please upload your picture'
    failIfAny(errors)

    if (!(await Course.exists({ _id: courseId }))) {
        throw new AppError(400, 'Please choose a valid course', { course: 'Choose a course' })
    }
    if (await Admission.exists({ user: req.user._id, course: courseId })) {
        throw new AppError(409, 'You have already applied for this course', { course: 'Already applied' })
    }

    const admission = await Admission.create({
        user: req.user._id,
        fullName, fatherName, email, phone,
        course: courseId, classMode, branch, additionalInformation,
        photo: req.upload.buffer,
        photoType: req.upload.contentType,
        hasPicture: true,
    })

    res.status(201).json({
        success: true,
        message: 'Admission application submitted successfully',
        data: { _id: admission._id, admissionStatus: admission.admissionStatus },
    })
}

// GET /api/addmission/mine  (the student's own applications, only the fields they need)
const getMyAdmissions = async (req, res) => {
    const admissions = await Admission.find({ user: req.user._id })
        .select('course classMode branch admissionStatus paymentStatus reviewNote createdAt')
        .populate('course', 'title courseCode')
        .sort({ createdAt: -1 })

    const data = await Promise.all(admissions.map(async (admission) => {
        const enrollment = await Enrollment.findOne({ admission: admission._id }).select('_id')
        let voucher = null
        if (enrollment) {
            const voucherFields = 'voucherNumber amount dueDate status monthNumber totalMonths paymentSubmissionStatus'
            voucher = await Voucher.findOne({ enrollment: enrollment._id, status: 'unpaid' }).sort({ monthNumber: 1 }).select(voucherFields)
            if (!voucher) voucher = await Voucher.findOne({ enrollment: enrollment._id, status: { $ne: 'cancelled' } }).sort({ monthNumber: -1 }).select(voucherFields)
        }
        return { ...admission.toJSON(), voucher }
    }))
    res.status(200).json({ success: true, count: data.length, data })
}

// GET /api/addmission  (admin)
const getAllAdmissions = async (req, res) => {
    const { page, limit, skip } = pageParams(req.query)
    const filter = {}
    if (ADMISSION_STATUSES.includes(req.query.status)) filter.admissionStatus = req.query.status

    const search = text(typeof req.query.search === 'string' ? req.query.search : '', 60)
    if (search) {
        const pattern = new RegExp(search.replace(/[.*+?^${}()|[\]\\]/g, '\\$&'), 'i')
        filter.$or = [{ fullName: pattern }, { email: pattern }, { phone: pattern }]
    }

    const [data, total] = await Promise.all([
        Admission.find(filter).populate('course', 'title courseCode').select('-__v').sort({ createdAt: -1 }).skip(skip).limit(limit),
        Admission.countDocuments(filter),
    ])
    res.status(200).json({ success: true, total, page, totalPages: Math.ceil(total / limit), data })
}

// GET /api/addmission/:id  (admin)
const getAdmissionById = async (req, res) => {
    const admission = await Admission.findById(req.params.id)
        .populate('course', 'title courseCode')
        .populate('user', 'name email')
        .select('-__v')
    if (!admission) throw new AppError(404, 'Admission not found')
    res.status(200).json({ success: true, data: admission })
}

// GET /api/addmission/:id/photo  (admin only)
const getAdmissionPhoto = async (req, res) => {
    const admission = await Admission.findById(req.params.id).select('+photo +photoType')
    if (!admission?.photo) throw new AppError(404, 'No picture found')
    res.set('Content-Type', admission.photoType)
    res.set('Cache-Control', 'private, max-age=300')
    res.send(admission.photo)
}

// PATCH /api/addmission/:id/status  (admin)
const updateAdmissionStatus = async (req, res) => {
    const admissionStatus = text(req.body.admissionStatus, 20)
    // Legacy paymentStatus values are intentionally ignored. Fee state is managed by voucher verification.
    if (!admissionStatus) throw new AppError(400, 'Please provide an admission status')
    if (!ADMISSION_STATUSES.includes(admissionStatus)) throw new AppError(400, 'Invalid admission status')

    const admission = await Admission.findById(req.params.id)
    if (!admission) throw new AppError(404, 'Admission not found')

    admission.admissionStatus = admissionStatus
    if (req.body.reviewNote !== undefined) admission.reviewNote = text(req.body.reviewNote, 300)
    admission.reviewedBy = req.user._id
    admission.reviewedAt = new Date()
    await admission.save()

    await applyDecision(admission)

    await admission.populate('course', 'title courseCode')
    res.status(200).json({ success: true, message: 'Admission updated successfully', data: admission })
}

// DELETE /api/addmission/:id  (admin)
const deleteAdmission = async (req, res) => {
    const admission = await Admission.findById(req.params.id)
    if (!admission) throw new AppError(404, 'Admission not found')

    await cancelCourseVouchers({ student: admission.user, course: admission.course })
    await Enrollment.deleteOne({ admission: admission._id })
    await admission.deleteOne()

    res.status(200).json({ success: true, message: 'Admission deleted successfully' })
}

module.exports = {
    getOptions,
    createAdmission,
    getMyAdmissions,
    getAllAdmissions,
    getAdmissionById,
    getAdmissionPhoto,
    updateAdmissionStatus,
    deleteAdmission,
}
