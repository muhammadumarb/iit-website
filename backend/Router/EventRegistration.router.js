const express = require('express')
const router = express.Router()
const { register, getMine, getAll, setStatus, remove } = require('../controller/EventRegistration')
const { Auth, RoleAuth, AdminOnly } = require('../middleware/Auth')
const limits = require('../middleware/rateLimit')
const validateId = require('../utils/validateId')

router.param('id', validateId)
router.use(Auth)

// Students
router.post('/', RoleAuth('user'), limits.eventRegistration, register)
router.get('/mine', RoleAuth('user'), getMine)

// Admin
router.get('/', AdminOnly, getAll)
router.patch('/:id/status', AdminOnly, setStatus)
router.delete('/:id', AdminOnly, remove)

module.exports = router
