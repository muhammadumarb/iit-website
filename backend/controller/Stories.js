const Story = require('../model/Story.model')
const { text, failIfAny } = require('../utils/validate')
const { toBool } = require('../utils/parse')
const { saveImage, removeImage } = require('../service/storage.service')
const AppError = require('../utils/AppError')

const readStoryFields = (body, { partial }) => {
    const fields = {}
    const errors = {}
    for (const [key, max] of [['name', 80], ['course', 100], ['quote', 300]]) {
        if (!partial || body[key] !== undefined) {
            fields[key] = text(body[key], max)
            if (!fields[key]) errors[key] = `${key[0].toUpperCase()}${key.slice(1)} is required`
        }
    }
    if (body.isPublished !== undefined) fields.isPublished = toBool(body.isPublished)
    failIfAny(errors)
    return fields
}

// Public list only shows published stories; admins can ask for all of them.
exports.getStories = async (req, res) => {
    const filter = req.query.all === 'true' && req.user?.role === 'admin' ? {} : { isPublished: true }
    const data = await Story.find(filter).sort({ createdAt: -1 })
    res.status(200).json({ success: true, count: data.length, data })
}

exports.createStory = async (req, res) => {
    const fields = readStoryFields(req.body, { partial: false })

    const photo = await saveImage(req.upload, 'stories')
    try {
        const data = await Story.create({ ...fields, photo: photo.url, photoFileId: photo.fileId })
        res.status(201).json({ success: true, message: 'Story created', data })
    } catch (error) {
        await removeImage(photo)
        throw error
    }
}

exports.updateStory = async (req, res) => {
    const story = await Story.findById(req.params.id).select('+photoFileId')
    if (!story) throw new AppError(404, 'Story not found')

    story.set(readStoryFields(req.body, { partial: true }))

    const oldPhoto = { url: story.photo, fileId: story.photoFileId }
    const newPhoto = await saveImage(req.upload, 'stories')
    if (newPhoto.url) {
        story.photo = newPhoto.url
        story.photoFileId = newPhoto.fileId
    }

    try {
        await story.save()
    } catch (error) {
        await removeImage(newPhoto)
        throw error
    }
    if (newPhoto.url) await removeImage(oldPhoto)
    res.status(200).json({ success: true, message: 'Story updated', data: story })
}

exports.deleteStory = async (req, res) => {
    const story = await Story.findByIdAndDelete(req.params.id).select('+photoFileId')
    if (!story) throw new AppError(404, 'Story not found')
    await removeImage({ url: story.photo, fileId: story.photoFileId })
    res.status(200).json({ success: true, message: 'Story deleted' })
}
