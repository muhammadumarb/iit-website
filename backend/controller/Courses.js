const coursesModel = require('../model/Courses.model')
const Admission = require('../model/Addmission.model')
const Enrollment = require('../model/Enrollment.model')
const { text, isRealDate, failIfAny } = require('../utils/validate')
const { toBool, toIconName } = require('../utils/parse')
const { saveImage, removeImage } = require('../service/storage.service')
const AppError = require('../utils/AppError')

// Reads a whole number from a form value. Empty means "not given" (returns undefined).
const readWholeNumber = (value, { min, max }) => {
    if (value === undefined || value === null || String(value).trim() === '') return undefined
    const n = Number(value)
    return Number.isInteger(n) && n >= min && n <= max ? n : NaN
}

// A course that charges a fee must say how many months it is split into.
// The start date is optional: without it the months count from the day the student is accepted.
const checkFeeRules = ({ totalFee, durationMonths }) => {
    const errors = {}
    if (totalFee > 0) {
        if (!(durationMonths >= 1)) errors.durationMonths = 'Enter the number of fee months (1-60)'
        else if (totalFee < durationMonths) errors.totalFee = `Total fee must be at least Rs. ${durationMonths} (Rs. 1 per month)`
    }
    failIfAny(errors)
}

// lessons can come as an array or as one lesson per line of text
const readLessons = (value) => {
    const list = Array.isArray(value) ? value : typeof value === 'string' ? value.split('\n') : []
    return list.map((item) => text(typeof item === 'string' ? item : item?.title, 120)).filter(Boolean).slice(0, 100)
}

// Reads only the fields an admin is allowed to set. Missing fields stay untouched on update.
const readCourseFields = (body, { partial }) => {
    const fields = {}
    const errors = {}
    const has = (key) => body[key] !== undefined

    if (has('courseCode')) {
        const code = text(body.courseCode, 24).toUpperCase()
        if (code && !/^[A-Z0-9-]+$/.test(code)) errors.courseCode = 'Use letters, numbers and hyphens only'
        else fields.courseCode = code || undefined
    }
    if (!partial || has('title')) {
        fields.title = text(body.title, 100)
        if (!fields.title) errors.title = 'Title is required'
    }
    if (!partial || has('description')) {
        fields.description = text(body.description, 2000)
        if (!fields.description) errors.description = 'Description is required'
    }
    if (!partial || has('level')) {
        fields.level = text(body.level, 40)
        if (!fields.level) errors.level = 'Level is required'
    }
    if (!partial || has('duration')) {
        fields.duration = text(body.duration, 40)
        if (!fields.duration) errors.duration = 'Duration is required'
    }
    if (has('icon')) fields.icon = toIconName(body.icon)
    if (has('newBadge')) fields.newBadge = toBool(body.newBadge)
    if (has('lessons')) fields.lessons = readLessons(body.lessons).map((title) => ({ title }))

    if (has('totalFee')) {
        const fee = readWholeNumber(body.totalFee, { min: 0, max: 10000000 })
        if (Number.isNaN(fee)) errors.totalFee = 'Enter a whole amount in rupees (0 for a free course)'
        else fields.totalFee = fee ?? 0
    }
    if (has('durationMonths')) {
        const months = readWholeNumber(body.durationMonths, { min: 0, max: 60 })
        if (Number.isNaN(months)) errors.durationMonths = 'Enter a whole number of months (1-60)'
        else fields.durationMonths = months ?? 0
    }
    if (has('startDate')) {
        fields.startDate = text(body.startDate, 10)
        if (fields.startDate && !isRealDate(fields.startDate)) errors.startDate = 'Enter a real date in the format YYYY-MM-DD'
    }

    failIfAny(errors)
    return fields
}

exports.getAllcourses = async (req, res) => {
    const courses = await coursesModel.find().sort({ createdAt: 1 })
    res.status(200).json({ success: true, count: courses.length, data: courses })
}

exports.getCourseById = async (req, res) => {
    const course = await coursesModel.findById(req.params.id)
    if (!course) throw new AppError(404, 'Course not found')
    res.status(200).json({ success: true, data: course })
}

exports.createCourse = async (req, res) => {
    const fields = readCourseFields(req.body, { partial: false })
    checkFeeRules(fields)
    if (fields.courseCode && await coursesModel.exists({ courseCode: fields.courseCode })) {
        throw new AppError(409, 'A course with this code already exists', { courseCode: 'Already exists' })
    }
    if (await coursesModel.exists({ title: fields.title })) {
        throw new AppError(409, 'A course with this title already exists', { title: 'Already exists' })
    }

    const image = await saveImage(req.upload, 'courses')
    try {
        const course = await coursesModel.create({ ...fields, image: image.url, imageFileId: image.fileId })
        res.status(201).json({ success: true, message: 'Course created', data: course })
    } catch (error) {
        await removeImage(image)
        throw error
    }
}

exports.updateCourse = async (req, res) => {
    const course = await coursesModel.findById(req.params.id).select('+imageFileId')
    if (!course) throw new AppError(404, 'Course not found')

    const updates = readCourseFields(req.body, { partial: true })
    if (updates.courseCode && await coursesModel.exists({ courseCode: updates.courseCode, _id: { $ne: req.params.id } })) {
        throw new AppError(409, 'A course with this code already exists', { courseCode: 'Already exists' })
    }
    course.set(updates)
    checkFeeRules(course) // looks at the final values: the new ones mixed with the saved ones

    const oldImage = { url: course.image, fileId: course.imageFileId }
    const newImage = await saveImage(req.upload, 'courses')
    if (newImage.url) {
        course.image = newImage.url
        course.imageFileId = newImage.fileId
    }

    try {
        await course.save()
    } catch (error) {
        await removeImage(newImage)
        throw error
    }
    if (newImage.url) await removeImage(oldImage)
    res.status(200).json({ success: true, message: 'Course updated', data: course })
}

exports.deleteCourse = async (req, res) => {
    const inUse = (await Admission.exists({ course: req.params.id })) || (await Enrollment.exists({ course: req.params.id }))
    if (inUse) {
        throw new AppError(409, 'This course has applications or enrolled students and cannot be deleted')
    }
    const course = await coursesModel.findByIdAndDelete(req.params.id).select('+imageFileId')
    if (!course) throw new AppError(404, 'Course not found')
    await removeImage({ url: course.image, fileId: course.imageFileId })
    res.status(200).json({ success: true, message: 'Course deleted' })
}
