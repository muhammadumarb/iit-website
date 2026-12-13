const multer = require('multer')
const AppError = require('../utils/AppError')

const MAX_SIZE = 2 * 1024 * 1024 // 2 MB

// Looks at the first bytes of the file. The mimetype the browser sends can be faked.
const detectImageType = (buffer) => {
    if (buffer.length < 12) return null
    if (buffer[0] === 0xff && buffer[1] === 0xd8 && buffer[2] === 0xff) return { extension: '.jpg', contentType: 'image/jpeg' }
    if (buffer.subarray(0, 8).equals(Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]))) return { extension: '.png', contentType: 'image/png' }
    if (buffer.subarray(0, 4).toString() === 'RIFF' && buffer.subarray(8, 12).toString() === 'WEBP') return { extension: '.webp', contentType: 'image/webp' }
    return null
}

const memoryUpload = multer({
    storage: multer.memoryStorage(),
    limits: { fileSize: MAX_SIZE, files: 1 },
    fileFilter: (req, file, cb) => {
        const allowed = ['image/jpeg', 'image/png', 'image/webp'].includes(file.mimetype)
        cb(allowed ? null : new AppError(400, 'Only JPG, PNG and WEBP images are allowed'), allowed)
    },
})

// Reads one image from a form field and checks it. Nothing is saved here: the controller
// saves req.upload (with saveImage) only after the rest of the form has been validated.
//   router.post('/', ...imageUpload('image'), createCourse)
const imageUpload = (field, { required = false } = {}) => {
    const check = (req, res, next) => {
        if (!req.file) {
            if (required) throw new AppError(400, 'Image is required', { [field]: 'Please choose an image' })
            return next()
        }
        const type = detectImageType(req.file.buffer)
        if (!type) throw new AppError(400, 'File is not a valid JPG, PNG or WEBP image', { [field]: 'Invalid image' })
        req.upload = { buffer: req.file.buffer, ...type }
        next()
    }
    return [memoryUpload.single(field), check]
}

module.exports = { imageUpload }
