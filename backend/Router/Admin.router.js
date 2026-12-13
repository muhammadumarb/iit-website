const express = require('express')
const router = express.Router()
const { getStats, getUsers, getUserDetail, setUserActive } = require('../controller/Admin')
const { Auth, AdminOnly } = require('../middleware/Auth')
const validateId = require('../utils/validateId')

router.param('id', validateId)
router.use(Auth, AdminOnly)

router.get('/stats', getStats)
router.get('/users', getUsers)
router.get('/users/:id', getUserDetail)
router.patch('/users/:id', setUserActive)

module.exports = router
