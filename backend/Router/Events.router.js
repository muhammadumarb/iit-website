const express = require('express')
const router = express.Router()
const { getAll, getOne, create, update, remove } = require('../controller/Events')
const { Auth, AdminOnly } = require('../middleware/Auth')
const { imageUpload } = require('../middleware/Multer')
const validateId = require('../utils/validateId')

router.param('id', validateId)

// Public
router.get('/', getAll)
router.get('/:id', getOne)

// Admin only
router.post('/', Auth, AdminOnly, ...imageUpload('image'), create)
router.put('/:id', Auth, AdminOnly, ...imageUpload('image'), update)
router.delete('/:id', Auth, AdminOnly, remove)

module.exports = router
