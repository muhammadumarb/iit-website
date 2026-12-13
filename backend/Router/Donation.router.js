const express = require('express')
const router = express.Router()
const {
    initiateDonation, handlePostback, handleIPN, getDonationStatus, getAllDonations, reconcileDonation,
} = require('../controller/Donation')
const { Auth, OptionalAuth, AdminOnly } = require('../middleware/Auth')
const limits = require('../middleware/rateLimit')
const validateId = require('../utils/validateId')

router.param('id', validateId)

// Easypay posts form data to the postback and IPN routes
router.use(express.urlencoded({ extended: false, limit: '20kb' }))

// Public
router.post('/initiate', limits.donation, OptionalAuth, initiateDonation)
router.all('/postback', limits.donation, handlePostback)
router.post('/ipn', limits.donation, handleIPN)
router.get('/status/:reference', limits.donation, getDonationStatus)

// Admin
router.get('/', Auth, AdminOnly, getAllDonations)
router.patch('/:id/reconcile', Auth, AdminOnly, reconcileDonation)

module.exports = router
