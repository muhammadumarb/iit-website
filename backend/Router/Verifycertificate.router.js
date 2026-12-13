const express = require('express')
const router = express.Router()
const { verifyCertificate, getCertificates, createCertificate, deleteCertificate } = require('../controller/Verifycertificate')
const { Auth, AdminOnly } = require('../middleware/Auth')
const limits = require('../middleware/rateLimit')
const validateId = require('../utils/validateId')

router.param('id', validateId)

router.get('/verify/:number', limits.certificate, verifyCertificate)

router.get('/', Auth, AdminOnly, getCertificates)
router.post('/', Auth, AdminOnly, createCertificate)
router.delete('/:id', Auth, AdminOnly, deleteCertificate)

module.exports = router
