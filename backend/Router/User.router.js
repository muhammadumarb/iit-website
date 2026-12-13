const express = require('express')
const router = express.Router()
const { createAccount, loginAccount, LogOut, RefreshToken, getMe } = require('../controller/User')
const { Auth } = require('../middleware/Auth')
const limits = require('../middleware/rateLimit')

router.post('/register', limits.auth, createAccount)
router.post('/login', limits.auth, loginAccount)
router.post('/refresh', limits.refresh, RefreshToken)
router.post('/logout', LogOut)
router.get('/me', Auth, getMe)

module.exports = router
