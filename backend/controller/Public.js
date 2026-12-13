const userModel = require('../model/User.model')
const Course = require('../model/Courses.model')
const Certificate = require('../model/Verifycertificate.model')
const Event = require('../model/Events.model')

// GET /api/public/stats  (numbers for the home page)
exports.getPublicStats = async (req, res) => {
    const [students, courses, certificates, events] = await Promise.all([
        userModel.countDocuments({ role: 'user', isActive: true }),
        Course.countDocuments(),
        Certificate.countDocuments(),
        Event.countDocuments(),
    ])
    res.status(200).json({ success: true, data: { students, courses, certificates, events } })
}
