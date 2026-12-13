const fs = require('fs/promises')
const path = require('path')
const crypto = require('crypto')
const AppError = require('../utils/AppError')

const uploadsRoot = path.join(__dirname, '../uploads/public')
const IMAGEKIT_UPLOAD = 'https://upload.imagekit.io/api/v1/files/upload'
const IMAGEKIT_API = 'https://api.imagekit.io/v1/files'

// Public images (courses, events, stories) go to ImageKit when IMAGEKIT_PRIVATE_KEY is set,
// otherwise they are saved in the uploads folder. A server with a temporary disk
// (Render, Railway, Heroku...) loses that folder on every deploy, so use ImageKit there.
const useImageKit = () =>  Boolean(process.env.IMAGEKIT_PRIVATE_KEY?.trim())
 

const imageKitAuth = () => 'Basic ' + Buffer.from(`${process.env.IMAGEKIT_PRIVATE_KEY}:`).toString('base64')

const saveToImageKit = async ({ buffer, extension, contentType }, folder) => {
    const fileName = crypto.randomUUID() + extension
    const form = new FormData()
    form.append('file', new Blob([buffer], { type: contentType }), fileName)
    form.append('fileName', fileName)
    form.append('folder', `/${process.env.IMAGEKIT_FOLDER || 'iit'}/${folder}`)
    form.append('useUniqueFileName', 'true')

    let response
    try {
        response = await fetch(IMAGEKIT_UPLOAD, {
            method: 'POST',
            headers: { Authorization: imageKitAuth() },
            body: form,
            signal: AbortSignal.timeout(20000),
        })
    } catch (error) {
        console.error('ImageKit upload failed:', error.message)
        throw new AppError(502, 'The image could not be uploaded. Please try again.')
    }

   if (!response.ok) {
    const errorDetails = await response.text();

    console.error('ImageKit Upload Error:', {
        status: response.status,
        details: errorDetails,
        requestId: response.headers.get('x-ik-requestId'),
    });

    throw new AppError(
        502,
        'ImageKit upload failed. Check backend logs.'
    );
}

const file = await response.json();

if (!file.url || !file.fileId) {
    throw new AppError(
        502,
        'ImageKit returned an incomplete upload response.'
    );
}

return {
    url: file.url,
    fileId: file.fileId,
};
}

const saveToDisk = async ({ buffer, extension }, folder) => {
    const dir = path.join(uploadsRoot, folder)
    const filename = crypto.randomUUID() + extension
    await fs.mkdir(dir, { recursive: true })
    await fs.writeFile(path.join(dir, filename), buffer)
    return { url: `/uploads/${folder}/${filename}`, fileId: '' }
}

// upload is req.upload from the upload middleware. Returns { url, fileId }, or empty values if no file was sent.
const saveImage = async (upload, folder) => {
    if (!upload) return { url: '', fileId: '' }
    return useImageKit() ? saveToImageKit(upload, folder) : saveToDisk(upload, folder)
}

// Deletes an image we saved earlier. Never throws: a leftover file is better than a failed request.
const removeImage = async ({ url, fileId } = {}) => {
    if (!url) return
    try {
        if (fileId && useImageKit()) {
            await fetch(`${IMAGEKIT_API}/${fileId}`, { method: 'DELETE', headers: { Authorization: imageKitAuth() } })
        } else if (url.startsWith('/uploads/')) {
            const file = path.join(uploadsRoot, url.replace('/uploads/', ''))
            if (path.resolve(file).startsWith(uploadsRoot)) await fs.unlink(file)
        }
    } catch (error) {
        console.error('Could not delete image:', error.message)
    }
}

module.exports = { saveImage, removeImage, useImageKit, uploadsRoot }
