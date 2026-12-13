const multer = require('multer')
const { isProd } = require('../confiq/env')

const notFound = (req, res) => {
    res.status(404).json({ success: false, message: `Route not found: ${req.method} ${req.originalUrl}` })
}

// One place that turns every error into a JSON response.
// eslint-disable-next-line no-unused-vars
const errorHandler = (err, req, res, next) => {
    if (res.headersSent) return next(err)

    if (err.type === 'entity.parse.failed') {
        return res.status(400).json({ success: false, message: 'Invalid JSON body' })
    }

    if (err.status && err.message) {
        return res.status(err.status).json({ success: false, message: err.message, errors: err.errors })
    }

    if (err.name === 'ValidationError') {
        const errors = {}
        Object.values(err.errors).forEach((e) => { errors[e.path] = e.message })
        return res.status(400).json({ success: false, message: 'Validation failed', errors })
    }

    if (err.name === 'CastError') {
        return res.status(400).json({ success: false, message: 'Invalid value for ' + err.path })
    }

    if (err.code === 11000) {
        const field = Object.keys(err.keyPattern || {})[0] || 'value'
        return res.status(409).json({ success: false, message: `That ${field} is already in use` })
    }

    if (err instanceof multer.MulterError) {
        const message = err.code === 'LIMIT_FILE_SIZE' ? 'Image is too large (max 2 MB)' : 'Upload failed'
        return res.status(400).json({ success: false, message })
    }

    console.error(err)
    res.status(500).json({
        success: false,
        message: 'Something went wrong on the server',
        ...(isProd() ? {} : { detail: err.message }),
    })
}

module.exports = { notFound, errorHandler }
