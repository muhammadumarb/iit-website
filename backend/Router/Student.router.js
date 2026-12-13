const express = require('express')
const router = express.Router()
const { getDashboard, updateProfile, getMyCertificates } = require('../controller/Student')
const { Auth, RoleAuth } = require('../middleware/Auth')

// Everything here belongs to the logged in student. Admins have their own portal.
router.use(Auth, RoleAuth('user'))

router.get('/dashboard', getDashboard)
router.patch('/profile', updateProfile)
router.get('/certificates', getMyCertificates)

module.exports = router
