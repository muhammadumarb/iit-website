const express = require('express')
const router = express.Router()
const { getMyVouchers, getVoucher, getAllVouchers, submitReceipt, requestResubmission, markPaid, markUnpaid, generateNow } = require('../controller/Voucher')
const { Auth, RoleAuth, AdminOnly } = require('../middleware/Auth')
const validateId = require('../utils/validateId')

router.param('id', validateId)
router.use(Auth)

// Student
router.get('/mine', RoleAuth('user'), getMyVouchers)

// Admin (these fixed paths come before "/:id")
router.post('/generate', AdminOnly, generateNow)
router.get('/', AdminOnly, getAllVouchers)

// One voucher: its student or an admin (checked inside)
router.get('/:id', getVoucher)
router.patch('/:id/receipt-submitted', RoleAuth('user'), submitReceipt)

router.patch('/:id/request-resubmission', AdminOnly, requestResubmission)
router.patch('/:id/pay', AdminOnly, markPaid)
router.patch('/:id/unpay', AdminOnly, markUnpaid)

module.exports = router
