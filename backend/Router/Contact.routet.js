const express = require('express')
const router = express.Router()
const { createContact, getAllContacts, getContactById, updateContactStatus, deleteContact } = require('../controller/Contact')
const { Auth, AdminOnly } = require('../middleware/Auth')
const limits = require('../middleware/rateLimit')
const validateId = require('../utils/validateId')

router.param('id', validateId)

router.post('/', limits.contact, createContact)

router.get('/', Auth, AdminOnly, getAllContacts)
router.get('/:id', Auth, AdminOnly, getContactById)
router.patch('/:id/status', Auth, AdminOnly, updateContactStatus)
router.delete('/:id', Auth, AdminOnly, deleteContact)

module.exports = router
