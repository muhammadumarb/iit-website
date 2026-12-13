// Adds sample courses, events and stories from the JSON files in /seed.
// Safe to run more than once: anything that already exists is skipped.
// Course pictures from seed/images go through the same storage as admin uploads (ImageKit or the uploads folder).
// Usage: npm run seed
require('dotenv').config()
const fs = require('fs')
const path = require('path')
const mongoose = require('mongoose')
const Course = require('../model/Courses.model')
const Event = require('../model/Events.model')
const Story = require('../model/Story.model')
const { saveImage } = require('../service/storage.service')

const read = (name) => require(`../seed/${name}.json`)

const contentTypes = { '.png': 'image/png', '.jpg': 'image/jpeg', '.webp': 'image/webp' }

// Uploads seed/images/<file> and returns { url, fileId } (empty values when there is no picture).
const uploadSeedImage = async (file, folder) => {
    const filePath = path.join(__dirname, '../seed/images', file || '')
    if (!file || !fs.existsSync(filePath)) return { url: '', fileId: '' }
    const extension = path.extname(file)
    return saveImage({ buffer: fs.readFileSync(filePath), extension, contentType: contentTypes[extension] }, folder)
}

const sets = [
    { label: 'courses', model: Course, data: read('courses'), key: (c) => ({ title: c.title }) },
    { label: 'events', model: Event, data: read('events'), key: (e) => ({ title: e.title, start: e.start }) },
    { label: 'stories', model: Story, data: read('stories'), key: (s) => ({ name: s.name, course: s.course }) },
]

const run = async () => {
    await mongoose.connect(process.env.MONGO_URI)

    for (const { label, model, data, key } of sets) {
        let added = 0
        let filled = 0

        for (const item of data) {
            const existing = await model.findOne(key(item))

            if (existing) {
                // a course seeded by an older version gets the picture and fee it was missing
                if (label === 'courses') {
                    let changed = false
                    if (!existing.image && item.image) {
                        const image = await uploadSeedImage(item.image, 'courses')
                        existing.set({ image: image.url, imageFileId: image.fileId })
                        changed = true
                    }
                    if (!existing.totalFee && item.totalFee) {
                        existing.set({ totalFee: item.totalFee, durationMonths: item.durationMonths, startDate: item.startDate })
                        changed = true
                    }
                    if (changed) {
                        await existing.save()
                        filled++
                    }
                }
                continue
            }

            if (label === 'courses') {
                const image = await uploadSeedImage(item.image, 'courses')
                await model.create({ ...item, image: image.url, imageFileId: image.fileId })
            } else {
                await model.create(item)
            }
            added++
        }
        console.log(`${label}: ${added} added, ${data.length - added} already there${filled ? `, ${filled} updated` : ''}`)
    }
}

run()
    .catch((error) => { console.error('Seed failed:', error.message); process.exitCode = 1 })
    .finally(() => mongoose.disconnect())
