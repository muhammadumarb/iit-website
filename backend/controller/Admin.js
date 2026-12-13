const userModel = require('../model/User.model')
const Course = require('../model/Courses.model')
const Event = require('../model/Events.model')
const Admission = require('../model/Addmission.model')
const Contact = require('../model/Contact.model')
const Donation = require('../model/Dontactio.model')
const Enrollment = require('../model/Enrollment.model')
const EventRegistration = require('../model/EventRegistration.model')
const Certificate = require('../model/Verifycertificate.model')
const { text, pageParams } = require('../utils/validate')
const { voucherTotals } = require('../service/voucher.service')
const AppError = require('../utils/AppError')

// GET /api/admin/stats
exports.getStats = async (req, res) => {
    const [
        totalUsers, totalStudents, totalCourses, totalEvents,
        totalAdmissions, pending, approved, rejected,
        totalContacts, unreadContacts, donationTotals, donationCount, recentAdmissions, vouchers, pendingEventRequests,
    ] = await Promise.all([
        userModel.countDocuments(),
        userModel.countDocuments({ role: 'user' }),
        Course.countDocuments(),
        Event.countDocuments(),
        Admission.countDocuments(),
        Admission.countDocuments({ admissionStatus: 'pending' }),
        Admission.countDocuments({ admissionStatus: 'approved' }),
        Admission.countDocuments({ admissionStatus: 'rejected' }),
        Contact.countDocuments(),
        Contact.countDocuments({ status: 'new' }),
        Donation.aggregate([{ $group: { _id: '$paymentStatus', count: { $sum: 1 }, amount: { $sum: '$amount' } } }]),
        Donation.countDocuments(),
        Admission.find().populate('course', 'title').select('fullName course admissionStatus createdAt').sort({ createdAt: -1 }).limit(5),
        voucherTotals(),
        EventRegistration.countDocuments({ status: 'pending' }),
    ])

    const byStatus = Object.fromEntries(donationTotals.map((row) => [row._id, row]))

    res.status(200).json({
        success: true,
        data: {
            users: { total: totalUsers, students: totalStudents, admins: totalUsers - totalStudents },
            courses: totalCourses,
            events: totalEvents,
            admissions: { total: totalAdmissions, pending, approved, rejected },
            contacts: { total: totalContacts, unread: unreadContacts },
            donations: {
                total: donationCount,
                paidCount: byStatus.paid?.count || 0,
                paidAmount: byStatus.paid?.amount || 0,
                pendingCount: byStatus.pending?.count || 0,
                failedCount: byStatus.failed?.count || 0,
            },
            vouchers,
            eventRequests: { pending: pendingEventRequests },
            recentAdmissions,
        },
    })
}

// GET /api/admin/users?role=&search=&page=
exports.getUsers = async (req, res) => {
    const { page, limit, skip } = pageParams(req.query)
    const filter = {}
    if (['admin', 'user'].includes(req.query.role)) filter.role = req.query.role

    const search = text(typeof req.query.search === 'string' ? req.query.search : '', 60)
    if (search) {
        const pattern = new RegExp(search.replace(/[.*+?^${}()|[\]\\]/g, '\\$&'), 'i')
        filter.$or = [{ name: pattern }, { email: pattern }]
    }

    const [data, total] = await Promise.all([
        userModel.find(filter).sort({ createdAt: -1 }).skip(skip).limit(limit),
        userModel.countDocuments(filter),
    ])
    res.status(200).json({ success: true, total, page, totalPages: Math.ceil(total / limit), data })
}

// GET /api/admin/users/:id  (student profile with their admissions and enrollments)
exports.getUserDetail = async (req, res) => {
    const user = await userModel.findById(req.params.id)
    if (!user) throw new AppError(404, 'User not found')

    const [admissions, enrollments, certificates] = await Promise.all([
        Admission.find({ user: user._id }).populate('course', 'title').select('-__v').sort({ createdAt: -1 }),
        Enrollment.find({ user: user._id }).populate('course', 'title').sort({ createdAt: -1 }),
        Certificate.find({ student: user._id }).select('certificateNumber courseTitle issuedAt'),
    ])

    res.status(200).json({
        success: true,
        data: {
            user,
            admissions,
            certificates,
            enrollments: enrollments.map((e) => ({
                _id: e._id,
                status: e.status,
                course: e.course && { _id: e.course._id, title: e.course.title },
            })),
        },
    })
}

// PATCH /api/admin/users/:id   { isActive }  -- roles are never changed through the API
exports.setUserActive = async (req, res) => {
    if (typeof req.body.isActive !== 'boolean') throw new AppError(400, 'isActive must be true or false')
    if (String(req.user._id) === req.params.id) throw new AppError(400, 'You cannot disable your own account')

    const user = await userModel.findById(req.params.id)
    if (!user) throw new AppError(404, 'User not found')
    if (user.role === 'admin') throw new AppError(403, 'Admin accounts cannot be changed here')

    user.isActive = req.body.isActive
    await user.save()
    res.status(200).json({ success: true, message: user.isActive ? 'User enabled' : 'User disabled', data: user })
}
