const express = require('express')
const router = express.Router()
const { getStories, createStory, updateStory, deleteStory } = require('../controller/Stories')
const { Auth, OptionalAuth, AdminOnly } = require('../middleware/Auth')
const { imageUpload } = require('../middleware/Multer')
const validateId = require('../utils/validateId')

router.param('id', validateId)

router.get('/', OptionalAuth, getStories)
router.post('/', Auth, AdminOnly, ...imageUpload('photo'), createStory)
router.put('/:id', Auth, AdminOnly, ...imageUpload('photo'), updateStory)
router.delete('/:id', Auth, AdminOnly, deleteStory)

module.exports = router
