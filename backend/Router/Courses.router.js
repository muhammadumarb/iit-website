const express = require('express')
const router = express.Router()
const { getAllcourses, getCourseById, createCourse, updateCourse, deleteCourse } = require('../controller/Courses')
const { Auth, AdminOnly } = require('../middleware/Auth')
const { imageUpload } = require('../middleware/Multer')
const validateId = require('../utils/validateId')

router.param('id', validateId)

router.get('/', getAllcourses)
router.get('/:id', getCourseById)
router.post('/', Auth, AdminOnly, ...imageUpload('image'), createCourse)
router.put('/:id', Auth, AdminOnly, ...imageUpload('image'), updateCourse)
router.delete('/:id', Auth, AdminOnly, deleteCourse)

module.exports = router
