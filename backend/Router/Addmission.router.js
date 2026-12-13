const express = require('express')
const router = express.Router()

const { imageUpload } = require('../middleware/Multer')
const { Auth, AdminOnly } = require('../middleware/Auth')
const limits = require('../middleware/rateLimit')
const validateId = require('../utils/validateId')
const {
    getOptions,
    createAdmission,
    getMyAdmissions,
    getAllAdmissions,
    getAdmissionById,
    getAdmissionPhoto,
    updateAdmissionStatus,
    deleteAdmission,
} = require('../controller/Addmission')

router.param('id', validateId)

router.get('/options', getOptions)

// Student routes (must be logged in)
router.post('/apply', Auth, limits.admission, ...imageUpload('profilePicture'), createAdmission)
router.get('/mine', Auth, getMyAdmissions)

// Admin routes
router.get('/', Auth, AdminOnly, getAllAdmissions)
router.get('/:id', Auth, AdminOnly, getAdmissionById)
router.get('/:id/photo', Auth, AdminOnly, getAdmissionPhoto)
router.patch('/:id/status', Auth, AdminOnly, updateAdmissionStatus)
router.delete('/:id', Auth, AdminOnly, deleteAdmission)

module.exports = router
