// Image storage: the uploads folder, and ImageKit (its server is replaced by a fake one,
// so these tests check exactly what we send and how we react to its answers).
const { test, describe, before, after, beforeEach, afterEach } = require('node:test')
const assert = require('node:assert/strict')
const crypto = require('crypto')
const fs = require('fs')
const path = require('path')
const bcrypt = require('bcrypt')
const mongoose = require('mongoose')

process.env.NODE_ENV = 'test'
process.env.Access_TOKEN = crypto.randomBytes(32).toString('hex')
process.env.REFRESH_TOKEN = crypto.randomBytes(32).toString('hex')
process.env.CLIENT_URL = 'http://localhost:5173'
delete process.env.IMAGEKIT_PRIVATE_KEY
const MONGO = process.env.MONGO_URI_TEST_STORAGE || 'mongodb://127.0.0.1:27017/iit-test-storage'

const app = require('../app')
const limits = require('../middleware/rateLimit')
const storage = require('../service/storage.service')
const User = require('../model/User.model')
const Course = require('../model/Courses.model')
const Event = require('../model/Events.model')
const Story = require('../model/Story.model')

const PNG = Buffer.from('iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNkYPhfDwAChwGA60e6kgAAAABJRU5ErkJggg==', 'base64')
const upload = { buffer: PNG, extension: '.png', contentType: 'image/png' }
const realFetch = global.fetch
const KEY = 'private_test_key_123'

// A fake ImageKit. Every call to imagekit.io is recorded; everything else goes to the real fetch.
let calls, imageKitBehaviour
const fakeImageKit = () => {
    calls = []
    imageKitBehaviour = { uploadStatus: 200, throwOnUpload: false }
    global.fetch = async (url, init = {}) => {
        const address = String(url)
        if (!address.includes('imagekit.io')) return realFetch(url, init)
        calls.push({ url: address, method: init.method, headers: init.headers, body: init.body })
        if (address.startsWith('https://upload.imagekit.io')) {
            if (imageKitBehaviour.throwOnUpload) throw new Error('network down')
            if (imageKitBehaviour.uploadStatus !== 200) return new Response('{}', { status: imageKitBehaviour.uploadStatus })
            const id = crypto.randomBytes(6).toString('hex')
            const name = init.body.get('fileName')
            return new Response(JSON.stringify({ fileId: id, url: `https://ik.imagekit.io/demo${init.body.get('folder')}/${name}` }), { status: 200 })
        }
        return new Response('{}', { status: 204 })
    }
}
const uploads = () => calls.filter((c) => c.url.startsWith('https://upload.imagekit.io'))
const deletes = () => calls.filter((c) => c.method === 'DELETE')

let server, base
const ctx = {}
const resetLimits = async () => { for (const l of Object.values(limits)) for (const ip of ['127.0.0.1', '::1', '::ffff:127.0.0.1']) await l.resetKey(ip) }
const call = async (method, url, { token, form, body } = {}) => {
    const init = { method, headers: {} }
    if (token) init.headers.Authorization = `Bearer ${token}`
    if (form) init.body = form
    else if (body !== undefined) { init.headers['Content-Type'] = 'application/json'; init.body = JSON.stringify(body) }
    const res = await realFetch(base + url, init)
    return { status: res.status, body: await res.json().catch(() => null) }
}
const formWith = (fields, field = 'image') => {
    const form = new FormData()
    for (const [k, v] of Object.entries(fields)) form.append(k, v)
    form.append(field, new Blob([PNG], { type: 'image/png' }), 'pic.png')
    return form
}
const course = (over = {}) => ({ title: 'Course A', description: 'd', level: 'Beginner', duration: '1 month', ...over })
const filesIn = (folder) => { const dir = path.join(storage.uploadsRoot, folder); return fs.existsSync(dir) ? fs.readdirSync(dir).length : 0 }

before(async () => {
    await mongoose.connect(MONGO)
    await mongoose.connection.dropDatabase()
    await Promise.all(Object.values(mongoose.models).map((m) => m.init()))
    server = app.listen(0)
    base = `http://127.0.0.1:${server.address().port}`
    await User.create({ name: 'Admin', email: 'admin@s.test', password: await bcrypt.hash('Passw0rd!x', 12), role: 'admin' })
    await resetLimits()
    ctx.token = (await call('POST', '/api/auth/login', { body: { email: 'admin@s.test', password: 'Passw0rd!x' } })).body.accessToken
})

after(async () => {
    server.close()
    await mongoose.connection.dropDatabase()
    await mongoose.disconnect()
    for (const folder of ['courses', 'events', 'stories']) {
        const dir = path.join(storage.uploadsRoot, folder)
        if (fs.existsSync(dir)) fs.readdirSync(dir).forEach((f) => fs.unlinkSync(path.join(dir, f)))
    }
})

describe('uploads folder (no ImageKit key)', () => {
    test('with no key the folder is used', () => assert.equal(storage.useImageKit(), false))

    test('no upload means no image', async () => {
        assert.deepEqual(await storage.saveImage(undefined, 'courses'), { url: '', fileId: '' })
    })

    test('an image is saved under a random name and can be deleted', async () => {
        const image = await storage.saveImage(upload, 'courses')
        assert.match(image.url, /^\/uploads\/courses\/[0-9a-f-]{36}\.png$/)
        assert.equal(image.fileId, '')
        const file = path.join(storage.uploadsRoot, image.url.replace('/uploads/', ''))
        assert.ok(fs.existsSync(file))
        await storage.removeImage(image)
        assert.equal(fs.existsSync(file), false)
    })

    test('removeImage never deletes outside the uploads folder and never throws', async () => {
        const outside = path.join(__dirname, '../package.json')
        await storage.removeImage({ url: '/uploads/../../package.json' })
        assert.ok(fs.existsSync(outside))
        await storage.removeImage({ url: '/uploads/courses/does-not-exist.png' })
        await storage.removeImage({ url: 'https://elsewhere.example/x.png' })
        await storage.removeImage({})
        await storage.removeImage()
    })
})

describe('ImageKit', () => {
    beforeEach(() => {
        process.env.IMAGEKIT_PRIVATE_KEY = KEY
        delete process.env.IMAGEKIT_FOLDER
        fakeImageKit()
    })
    afterEach(() => {
        global.fetch = realFetch
        delete process.env.IMAGEKIT_PRIVATE_KEY
        delete process.env.IMAGEKIT_FOLDER
    })

    test('a private key switches storage to ImageKit', () => assert.equal(storage.useImageKit(), true))

    test('the upload request has the right address, login, folder and file', async () => {
        const image = await storage.saveImage(upload, 'courses')
        assert.equal(uploads().length, 1)
        const [request] = uploads()
        assert.equal(request.url, 'https://upload.imagekit.io/api/v1/files/upload')
        assert.equal(request.method, 'POST')
        assert.equal(request.headers.Authorization, 'Basic ' + Buffer.from(`${KEY}:`).toString('base64'))
        const form = request.body
        assert.equal(form.get('folder'), '/iit/courses')
        assert.equal(form.get('useUniqueFileName'), 'true')
        assert.match(form.get('fileName'), /^[0-9a-f-]{36}\.png$/)
        const file = form.get('file')
        assert.equal(file.type, 'image/png')
        assert.deepEqual(Buffer.from(await file.arrayBuffer()), PNG)
        assert.match(image.url, /^https:\/\/ik\.imagekit\.io\//)
        assert.ok(image.fileId)
    })

    test('the folder name can be changed with IMAGEKIT_FOLDER', async () => {
        process.env.IMAGEKIT_FOLDER = 'myschool'
        await storage.saveImage(upload, 'events')
        assert.equal(uploads()[0].body.get('folder'), '/myschool/events')
    })

    test('nothing is written to the local disk', async () => {
        const before = filesIn('courses')
        await storage.saveImage(upload, 'courses')
        assert.equal(filesIn('courses'), before)
    })

    test('if ImageKit refuses or is unreachable, the error is a clean 502 that does not leak the key', async () => {
        imageKitBehaviour.uploadStatus = 401
        await assert.rejects(storage.saveImage(upload, 'courses'), (e) => e.status === 502 && !e.message.includes(KEY))
        imageKitBehaviour = { uploadStatus: 200, throwOnUpload: true }
        await assert.rejects(storage.saveImage(upload, 'courses'), (e) => e.status === 502 && !e.message.includes(KEY))
    })

    test('removing an image calls ImageKit with its file id, and a failure is ignored', async () => {
        await storage.removeImage({ url: 'https://ik.imagekit.io/demo/iit/courses/a.png', fileId: 'file123' })
        assert.equal(deletes().length, 1)
        assert.equal(deletes()[0].url, 'https://api.imagekit.io/v1/files/file123')
        assert.equal(deletes()[0].headers.Authorization, 'Basic ' + Buffer.from(`${KEY}:`).toString('base64'))

        global.fetch = async () => { throw new Error('network down') }
        await storage.removeImage({ url: 'https://ik.imagekit.io/demo/iit/courses/a.png', fileId: 'file123' })  // must not throw
    })

    test('an older image from the uploads folder can still be deleted after switching to ImageKit', async () => {
        global.fetch = realFetch
        const old = await (async () => { delete process.env.IMAGEKIT_PRIVATE_KEY; const i = await storage.saveImage(upload, 'courses'); process.env.IMAGEKIT_PRIVATE_KEY = KEY; return i })()
        const file = path.join(storage.uploadsRoot, old.url.replace('/uploads/', ''))
        assert.ok(fs.existsSync(file))
        await storage.removeImage(old)
        assert.equal(fs.existsSync(file), false)
    })

    describe('through the admin API', () => {
        test('a course image goes to ImageKit; its file id is stored but never sent to the browser', async () => {
            const res = await call('POST', '/api/course', { token: ctx.token, form: formWith(course()) })
            assert.equal(res.status, 201, JSON.stringify(res.body))
            assert.match(res.body.data.image, /^https:\/\/ik\.imagekit\.io\/demo\/iit\/courses\//)
            assert.equal(res.body.data.imageFileId, undefined)
            const saved = await Course.findById(res.body.data._id).select('+imageFileId')
            assert.ok(saved.imageFileId)
            assert.equal(uploads().length, 1)
            ctx.course = saved
        })

        test('replacing the image uploads the new one and deletes the old one from ImageKit', async () => {
            const oldId = ctx.course.imageFileId
            const res = await call('PUT', `/api/course/${ctx.course._id}`, { token: ctx.token, form: formWith({ level: 'Advanced' }) })
            assert.equal(res.status, 200)
            assert.notEqual(res.body.data.image, ctx.course.image)
            assert.deepEqual(deletes().map((d) => d.url), [`https://api.imagekit.io/v1/files/${oldId}`])
            ctx.course = await Course.findById(ctx.course._id).select('+imageFileId')
        })

        test('updating without a new image does not touch ImageKit', async () => {
            const before = calls.length
            const res = await call('PUT', `/api/course/${ctx.course._id}`, { token: ctx.token, body: { level: 'Beginner' } })
            assert.equal(res.status, 200)
            assert.equal(calls.length, before)
            assert.equal(res.body.data.image, ctx.course.image)
        })

        test('deleting the course deletes its image from ImageKit', async () => {
            const res = await call('DELETE', `/api/course/${ctx.course._id}`, { token: ctx.token })
            assert.equal(res.status, 200)
            assert.deepEqual(deletes().map((d) => d.url).slice(-1), [`https://api.imagekit.io/v1/files/${ctx.course.imageFileId}`])
        })

        test('a form with mistakes never uploads anything', async () => {
            const bad = await call('POST', '/api/course', { token: ctx.token, form: formWith(course({ title: '' })) })
            assert.equal(bad.status, 400)
            const noMonths = await call('POST', '/api/course', { token: ctx.token, form: formWith(course({ totalFee: '9000' })) })
            assert.equal(noMonths.status, 400)
            assert.equal(uploads().length, 0, 'ImageKit was not called')
            assert.equal(await Course.countDocuments(), 0)
        })

        test('if ImageKit is down the course is not created and the admin gets a clear error', async () => {
            imageKitBehaviour.uploadStatus = 500
            const res = await call('POST', '/api/course', { token: ctx.token, form: formWith(course({ title: 'Never Saved' })) })
            assert.equal(res.status, 502)
            assert.match(res.body.message, /could not be uploaded/)
            assert.equal(await Course.countDocuments({ title: 'Never Saved' }), 0)
        })

        test('event images and story photos use ImageKit too, in their own folders', async () => {
            const event = await call('POST', '/api/events', { token: ctx.token, form: formWith({ title: 'Ev', start: '2030-01-01', time: '9', place: 'p' }) })
            assert.equal(event.status, 201, JSON.stringify(event.body))
            assert.match(event.body.data.image, /\/iit\/events\//)
            const story = await call('POST', '/api/stories', { token: ctx.token, form: formWith({ name: 'Hina', course: 'Python', quote: 'Good' }, 'photo') })
            assert.equal(story.status, 201)
            assert.match(story.body.data.photo, /\/iit\/stories\//)
            assert.equal(story.body.data.photoFileId, undefined)

            await call('DELETE', `/api/events/${event.body.data._id}`, { token: ctx.token })
            await call('DELETE', `/api/stories/${story.body.data._id}`, { token: ctx.token })
            assert.equal(deletes().length >= 2, true)
            assert.equal(await Event.countDocuments(), 0)
            assert.equal(await Story.countDocuments(), 0)
        })

        test('a fake image is still refused before ImageKit is called', async () => {
            const form = new FormData()
            form.append('title', 'Fake'); form.append('description', 'd'); form.append('level', 'b'); form.append('duration', '1')
            form.append('image', new Blob([Buffer.from('<?php echo 1; ?> not an image')], { type: 'image/png' }), 'x.png')
            const res = await call('POST', '/api/course', { token: ctx.token, form })
            assert.equal(res.status, 400)
            assert.equal(uploads().length, 0)
        })
    })
})

describe('uploads folder through the admin API', () => {
    test('with no key a course image is saved to disk, and is removed when it is replaced', async () => {
        const created = await call('POST', '/api/course', { token: ctx.token, form: formWith(course({ title: 'Local Course' })) })
        assert.equal(created.status, 201)
        const file = (url) => path.join(storage.uploadsRoot, url.replace('/uploads/', ''))
        assert.ok(fs.existsSync(file(created.body.data.image)))
        const replaced = await call('PUT', `/api/course/${created.body.data._id}`, { token: ctx.token, form: formWith({ level: 'x' }) })
        assert.equal(fs.existsSync(file(created.body.data.image)), false, 'the old file is gone')
        assert.ok(fs.existsSync(file(replaced.body.data.image)))
    })

    test('a form with mistakes leaves no file behind', async () => {
        const before = filesIn('courses')
        const res = await call('POST', '/api/course', { token: ctx.token, form: formWith(course({ title: 'Bad', totalFee: '5000' })) })
        assert.equal(res.status, 400)
        assert.equal(filesIn('courses'), before)
    })
})
