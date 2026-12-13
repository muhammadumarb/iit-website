const mongoose = require('mongoose')
const AppError = require('./AppError')

// router.param('id', validateId) rejects malformed ids with a 400 before any controller runs.
module.exports = (req, res, next, value) => {
    if (!mongoose.Types.ObjectId.isValid(value)) throw new AppError(400, 'Invalid ID')
    next()
}
