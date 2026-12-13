const Enrollment = require('../model/Enrollment.model')
const Admission = require('../model/Addmission.model')
const EventRegistration = require('../model/EventRegistration.model')
const Certificate = require('../model/Verifycertificate.model')
const userModel = require('../model/User.model')
const USERDTO = require('../DTO/RegisterDto')
const { text, failIfAny } = require('../utils/validate')

// What the student sees for a course they are enrolled in
const toStudentCourse = (enrollment) => {
    const { course } = enrollment
    return {
        _id: enrollment._id,
        enrolledAt: enrollment.createdAt,
        course: {
            _id: course._id, title: course.title, description: course.description,
            level: course.level, duration: course.duration, icon: course.icon, image: course.image,
        },
        lessons: course.lessons.map((lesson) => ({ _id: lesson._id, title: lesson.title })),
    }
}

const loadEnrollments = async (userId) => {
    const list = await Enrollment.find({ user: userId, status: 'active' }).populate('course').sort({ createdAt: -1 })
    return list.filter((enrollment) => enrollment.course).map(toStudentCourse)
}

// GET /api/student/dashboard
exports.getDashboard = async (req, res) => {
    const [enrollments, applications, registeredEvents] = await Promise.all([
        loadEnrollments(req.user._id),
        Admission.find({ user: req.user._id })
            .select('course admissionStatus paymentStatus reviewNote createdAt')
            .populate('course', 'title')
            .sort({ createdAt: -1 }),
        EventRegistration.countDocuments({ user: req.user._id, status: 'approved' }),
    ])

    res.status(200).json({
        success: true,
        data: {
            profile: new USERDTO(req.user),
            enrollments,
            applications,
            stats: { enrolledCourses: enrollments.length, applications: applications.length, registeredEvents },
        },
    })
}

// PATCH /api/student/profile
exports.updateProfile = async (req, res) => {
    const name = text(req.body.name, 60)
    failIfAny(name.length < 2 ? { name: 'Please enter your name' } : {})
    req.user.name = name
    await req.user.save()
    res.status(200).json({ success: true, message: 'Profile updated', user: new USERDTO(req.user) })
}

exports.loadEnrollments = loadEnrollments

// GET /api/student/certificates  (certificates an admin issued to this student)
exports.getMyCertificates = async (req, res) => {
    const list = await Certificate.find({ student: req.user._id }).sort({ issuedAt: -1 })
    const data = list.map((c) => ({
        _id: c._id, number: c.certificateNumber, name: c.studentName, fatherName: c.fatherName || '',
        course: c.courseTitle, duration: c.duration || '', startDate: c.startDate || '', endDate: c.endDate || '', issued: c.issuedAt,
    }))
    res.status(200).json({ success: true, data })
}
