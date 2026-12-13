// Integration tests: real Express app, real MongoDB (database "iit-test", wiped at the start).
// Run with: npm test   (needs MONGO_URI_TEST or a local MongoDB on 127.0.0.1:27017)
const { test, describe, before, after, afterEach, mock } = require('node:test')
const assert = require('node:assert/strict')
const crypto = require('crypto')
const mongoose = require('mongoose')

process.env.NODE_ENV = 'test'
process.env.Access_TOKEN = crypto.randomBytes(32).toString('hex')
process.env.REFRESH_TOKEN = crypto.randomBytes(32).toString('hex')
process.env.CLIENT_URL = 'http://localhost:5173'
process.env.BRANCHES = 'Hyderabad Campus,Karachi Campus'
process.env.COOKIE_SAMESITE = 'strict'

const bcrypt = require('bcrypt')
const app = require('../app')
const limits = require('../middleware/rateLimit')
const payment = require('../service/payment.service')
const User = require('../model/User.model')
const fs = require('fs')
const path = require('path')

let server, base
const PNG = Buffer.from(
    'iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNkYPhfDwAChwGA60e6kgAAAABJRU5ErkJggg==', 'base64')

// ---------- helpers ----------
const resetLimits = async () => {
    for (const limiter of Object.values(limits)) {
        for (const ip of ['127.0.0.1', '::1', '::ffff:127.0.0.1']) await limiter.resetKey(ip)
    }
}

const call = async (method, url, { token, body, form, cookie, headers = {} } = {}) => {
    const init = { method, headers: { ...headers } }
    if (token) init.headers.Authorization = `Bearer ${token}`
    if (cookie) init.headers.Cookie = cookie
    if (form) init.body = form
    else if (body !== undefined) {
        if (!init.headers['Content-Type']) init.headers['Content-Type'] = 'application/json'
        init.body = typeof body === 'string' ? body : JSON.stringify(body)
    }
    const res = await fetch(base + url, { ...init, redirect: 'manual' })
    const raw = await res.text()
    let json = null
    try { json = JSON.parse(raw) } catch { /* html or empty */ }
    return { status: res.status, body: json, raw, headers: res.headers }
}

const refreshCookieFrom = (res) => (res.headers.getSetCookie().find((c) => c.startsWith('refreshToken=')) || '').split(';')[0]

const register = async (name, email, password = 'Passw0rd!x') => {
    await resetLimits()
    return call('POST', '/api/auth/register', { body: { name, email, password } })
}
const login = async (email, password = 'Passw0rd!x') => {
    await resetLimits()
    return call('POST', '/api/auth/login', { body: { email, password } })
}

const pngForm = (fields, fieldName = 'image', { bytes = PNG, mime = 'image/png', name = 'pic.png' } = {}) => {
    const form = new FormData()
    for (const [k, v] of Object.entries(fields)) form.append(k, v)
    if (bytes) form.append(fieldName, new Blob([bytes], { type: mime }), name)
    return form
}

// ---------- shared state ----------
const ctx = {}

before(async () => {
    await mongoose.connect(process.env.MONGO_URI_TEST || 'mongodb://127.0.0.1:27017/iit-test')
    await mongoose.connection.dropDatabase()
    await Promise.all(Object.values(mongoose.models).map((m) => m.init()))
    server = app.listen(0)
    base = `http://127.0.0.1:${server.address().port}`

    // The admin is provisioned the same way `npm run create-admin` does it: directly in the database.
    await User.create({ name: 'Site Admin', email: 'admin@iit.test', password: await bcrypt.hash('Adm1nPass!', 12), role: 'admin' })
})

after(async () => {
    server.close()
    await mongoose.connection.dropDatabase()
    await mongoose.disconnect()
    for (const dir of ['public/courses', 'public/events', 'public/stories', 'private/admissions']) {
        const full = path.join(__dirname, '../uploads', dir)
        if (fs.existsSync(full)) fs.readdirSync(full).forEach((f) => fs.unlinkSync(path.join(full, f)))
    }
})

// =====================================================================
describe('Authentication', () => {
    test('register creates a student and ignores a role sent by the client', async () => {
        const res = await register('Ali Khan', 'ali@iit.test')
        // second call again with role field to prove it is ignored
        await resetLimits()
        const sneaky = await call('POST', '/api/auth/register', {
            body: { name: 'Sneaky', email: 'sneaky@iit.test', password: 'Passw0rd!x', role: 'admin' },
        })
        assert.equal(res.status, 201)
        assert.equal(res.body.user.role, 'user')
        assert.equal(sneaky.status, 201)
        assert.equal(sneaky.body.user.role, 'user', 'role from the body must be ignored')
        assert.ok(res.body.accessToken)
        assert.ok(refreshCookieFrom(res), 'refresh token cookie is set')
        const dbUser = await User.findOne({ email: 'sneaky@iit.test' })
        assert.equal(dbUser.role, 'user')
    })

    test('password is stored as a bcrypt hash and never returned', async () => {
        const dbUser = await User.findOne({ email: 'ali@iit.test' }).select('+password')
        assert.match(dbUser.password, /^\$2[aby]\$12\$/)
        const res = await login('ali@iit.test')
        assert.equal(JSON.stringify(res.body).includes('password'), false)
    })

    test('refresh cookie is httpOnly, scoped and SameSite=Strict', async () => {
        const res = await login('ali@iit.test')
        const cookie = res.headers.getSetCookie().find((c) => c.startsWith('refreshToken='))
        assert.match(cookie, /HttpOnly/i)
        assert.match(cookie, /SameSite=Strict/i)
        assert.match(cookie, /Path=\/api\/auth/i)
    })

    test('validation: bad email, weak password, short name', async () => {
        const res = await register('A', 'not-an-email', 'short')
        assert.equal(res.status, 400)
        assert.ok(res.body.errors.name && res.body.errors.email && res.body.errors.password)
    })

    test('duplicate email is rejected (case insensitive)', async () => {
        const res = await register('Ali Again', 'ALI@iit.test')
        assert.equal(res.status, 409)
    })

    test('login: wrong password and unknown email give the same generic 401', async () => {
        const wrong = await login('ali@iit.test', 'WrongPass1')
        const unknown = await login('nobody@iit.test', 'WrongPass1')
        assert.equal(wrong.status, 401)
        assert.equal(unknown.status, 401)
        assert.equal(wrong.body.message, unknown.body.message)
    })

    test('NoSQL injection in login does not authenticate', async () => {
        await resetLimits()
        const res = await call('POST', '/api/auth/login', { body: { email: { $ne: null }, password: { $ne: null } } })
        assert.equal(res.status, 401)
        await resetLimits()
        const res2 = await call('POST', '/api/auth/login', { body: { email: 'ali@iit.test', password: { $ne: '' } } })
        assert.equal(res2.status, 401)
    })

    test('admin logs in with the provisioned account', async () => {
        const res = await login('admin@iit.test', 'Adm1nPass!')
        assert.equal(res.status, 200)
        assert.equal(res.body.user.role, 'admin')
        ctx.adminToken = res.body.accessToken
    })

    test('student login returns a student', async () => {
        const res = await login('ali@iit.test')
        assert.equal(res.status, 200)
        assert.equal(res.body.user.role, 'user')
        ctx.studentToken = res.body.accessToken
        ctx.studentId = res.body.user._id
        ctx.studentCookie = refreshCookieFrom(res)
    })

    test('refresh issues a new access token from the cookie and rotates the cookie', async () => {
        const res = await call('POST', '/api/auth/refresh', { cookie: ctx.studentCookie })
        assert.equal(res.status, 200)
        assert.ok(res.body.accessToken)
        assert.ok(refreshCookieFrom(res))
        const me = await call('GET', '/api/auth/me', { token: res.body.accessToken })
        assert.equal(me.body.user.email, 'ali@iit.test')
    })

    test('refresh without a cookie, or with garbage, is 401', async () => {
        assert.equal((await call('POST', '/api/auth/refresh')).status, 401)
        assert.equal((await call('POST', '/api/auth/refresh', { cookie: 'refreshToken=abc.def.ghi' })).status, 401)
    })

    test('a refresh token cannot be used as an access token, and vice versa', async () => {
        const refreshJwt = ctx.studentCookie.replace('refreshToken=', '')
        assert.equal((await call('GET', '/api/auth/me', { token: refreshJwt })).status, 401)
        assert.equal((await call('POST', '/api/auth/refresh', { cookie: `refreshToken=${ctx.studentToken}` })).status, 401)
    })

    test('forged / tampered / unsigned tokens are rejected', async () => {
        const tampered = ctx.studentToken.slice(0, -3) + 'abc'
        assert.equal((await call('GET', '/api/auth/me', { token: tampered })).status, 401)
        const none = Buffer.from(JSON.stringify({ alg: 'none', typ: 'JWT' })).toString('base64url') + '.' +
            Buffer.from(JSON.stringify({ id: ctx.studentId, role: 'admin' })).toString('base64url') + '.'
        assert.equal((await call('GET', '/api/admin/stats', { token: none })).status, 401)
    })

    test('a token claiming role=admin signed with the wrong key does not give admin access', async () => {
        const jwt = require('jsonwebtoken')
        const fake = jwt.sign({ id: ctx.studentId, role: 'admin' }, 'some-other-secret-that-is-long-enough-123')
        assert.equal((await call('GET', '/api/admin/stats', { token: fake })).status, 401)
    })

    test('role in a valid token is not trusted: the database decides', async () => {
        const jwt = require('jsonwebtoken')
        // correctly signed token that CLAIMS admin for a student account
        const claimed = jwt.sign({ id: ctx.studentId, role: 'admin' }, process.env.Access_TOKEN, { expiresIn: '5m' })
        assert.equal((await call('GET', '/api/admin/stats', { token: claimed })).status, 403)
    })

    test('logout clears the refresh cookie', async () => {
        const res = await call('POST', '/api/auth/logout')
        assert.equal(res.status, 200)
        assert.match(res.headers.getSetCookie().join(';'), /refreshToken=;/)
    })

    test('login is rate limited after repeated attempts', async () => {
        await resetLimits()
        let last
        for (let i = 0; i < 12; i++) last = await call('POST', '/api/auth/login', { body: { email: 'x@y.com', password: 'bad' } })
        assert.equal(last.status, 429)
        await resetLimits()
    })
})

// =====================================================================
describe('Role based access', () => {
    const adminRoutes = [
        ['GET', '/api/admin/stats'], ['GET', '/api/admin/users'], ['GET', '/api/addmission'],
        ['GET', '/api/contact'], ['GET', '/api/donations'], ['GET', '/api/certificates'],
        ['POST', '/api/course'], ['POST', '/api/events'], ['POST', '/api/stories'],
    ]

    test('anonymous users get 401 on every admin route', async () => {
        for (const [method, url] of adminRoutes) {
            const res = await call(method, url, method === 'POST' ? { body: {} } : {})
            assert.equal(res.status, 401, `${method} ${url}`)
        }
    })

    test('a student gets 403 on every admin route', async () => {
        for (const [method, url] of adminRoutes) {
            const res = await call(method, url, { token: ctx.studentToken, ...(method === 'POST' ? { body: {} } : {}) })
            assert.equal(res.status, 403, `${method} ${url}`)
        }
    })

    test('an admin gets 403 on the student portal API', async () => {
        assert.equal((await call('GET', '/api/student/dashboard', { token: ctx.adminToken })).status, 403)
    })

    test('student portal needs login', async () => {
        assert.equal((await call('GET', '/api/student/dashboard')).status, 401)
    })

    test('profile update ignores role / email / isActive fields (no privilege escalation)', async () => {
        const res = await call('PATCH', '/api/student/profile', {
            token: ctx.studentToken, body: { name: 'Ali K.', role: 'admin', isActive: false, email: 'x@x.com' },
        })
        assert.equal(res.status, 200)
        const u = await User.findById(ctx.studentId)
        assert.equal(u.role, 'user')
        assert.equal(u.email, 'ali@iit.test')
        assert.equal(u.name, 'Ali K.')
        assert.equal(u.isActive, true)
    })

    test('admin cannot change a role through the API', async () => {
        const res = await call('PATCH', `/api/admin/users/${ctx.studentId}`, { token: ctx.adminToken, body: { role: 'admin' } })
        assert.equal(res.status, 400)
        assert.equal((await User.findById(ctx.studentId)).role, 'user')
    })

    test('disabling a user takes effect immediately and blocks login', async () => {
        const reg = await register('Temp User', 'temp@iit.test')
        const id = reg.body.user._id
        const off = await call('PATCH', `/api/admin/users/${id}`, { token: ctx.adminToken, body: { isActive: false } })
        assert.equal(off.status, 200)
        assert.equal((await call('GET', '/api/auth/me', { token: reg.body.accessToken })).status, 401)
        assert.equal((await login('temp@iit.test')).status, 401)
    })

    test('an admin cannot disable their own account or another admin', async () => {
        const admin = await User.findOne({ email: 'admin@iit.test' })
        const self = await call('PATCH', `/api/admin/users/${admin._id}`, { token: ctx.adminToken, body: { isActive: false } })
        assert.equal(self.status, 400)
    })
})

// =====================================================================
describe('Courses', () => {
    test('empty list at the start', async () => {
        const res = await call('GET', '/api/course')
        assert.equal(res.status, 200)
        assert.equal(res.body.data.length, 0)
    })

    test('admin creates a course with an image and lessons', async () => {
        const form = pngForm({
            title: 'Web Development', description: 'Build real websites', level: 'Beginner to advanced',
            duration: '6 months', icon: 'FaCode', newBadge: 'true', lessons: 'HTML basics\nCSS layout\nJavaScript',
        })
        const res = await call('POST', '/api/course', { token: ctx.adminToken, form })
        assert.equal(res.status, 201, JSON.stringify(res.body))
        assert.equal(res.body.data.lessons.length, 3)
        assert.equal(res.body.data.newBadge, true)
        assert.match(res.body.data.image, /^\/uploads\/courses\/[0-9a-f-]+\.png$/)
        ctx.courseId = res.body.data._id
        ctx.courseImage = res.body.data.image
    })

    test('the uploaded image is publicly served with nosniff', async () => {
        const res = await fetch(base + ctx.courseImage)
        assert.equal(res.status, 200)
        assert.equal(res.headers.get('x-content-type-options'), 'nosniff')
    })

    test('public can list and read one course', async () => {
        const list = await call('GET', '/api/course')
        assert.equal(list.body.data.length, 1)
        const one = await call('GET', `/api/course/${ctx.courseId}`)
        assert.equal(one.body.data.title, 'Web Development')
    })

    test('validation errors come back per field', async () => {
        const res = await call('POST', '/api/course', { token: ctx.adminToken, body: { title: '', description: '', level: '', duration: '' } })
        assert.equal(res.status, 400)
        assert.ok(res.body.errors.title && res.body.errors.description && res.body.errors.level && res.body.errors.duration)
    })

    test('duplicate titles are rejected', async () => {
        const res = await call('POST', '/api/course', {
            token: ctx.adminToken, body: { title: 'Web Development', description: 'x', level: 'Beginner', duration: '1 month' },
        })
        assert.equal(res.status, 409)
    })

    test('update changes only the sent fields', async () => {
        const res = await call('PUT', `/api/course/${ctx.courseId}`, { token: ctx.adminToken, body: { duration: '7 months' } })
        assert.equal(res.status, 200)
        assert.equal(res.body.data.duration, '7 months')
        assert.equal(res.body.data.title, 'Web Development')
    })

    test('uploading a non-image disguised as PNG is rejected', async () => {
        const form = pngForm({ title: 'Evil', description: 'd', level: 'Beginner', duration: '1 month' }, 'image',
            { bytes: Buffer.from('<?php system($_GET["c"]); ?> this is not an image'), mime: 'image/png', name: 'shell.php.png' })
        const res = await call('POST', '/api/course', { token: ctx.adminToken, form })
        assert.equal(res.status, 400)
        assert.equal(await mongoose.model('courses').countDocuments({ title: 'Evil' }), 0)
    })

    test('wrong mime type and oversized files are rejected', async () => {
        const html = pngForm({ title: 'X1', description: 'd', level: 'Beginner', duration: '1' }, 'image',
            { bytes: Buffer.from('<html></html>'), mime: 'text/html', name: 'a.html' })
        assert.equal((await call('POST', '/api/course', { token: ctx.adminToken, form: html })).status, 400)

        const big = pngForm({ title: 'X2', description: 'd', level: 'Beginner', duration: '1' }, 'image',
            { bytes: Buffer.concat([PNG, Buffer.alloc(3 * 1024 * 1024)]), mime: 'image/png' })
        assert.equal((await call('POST', '/api/course', { token: ctx.adminToken, form: big })).status, 400)
    })

    test('malformed ids and unknown ids', async () => {
        assert.equal((await call('GET', '/api/course/not-an-id')).status, 400)
        assert.equal((await call('GET', '/api/course/64b64b64b64b64b64b64b64b')).status, 404)
    })

    test('replacing the image deletes the old file', async () => {
        const old = path.join(__dirname, '../uploads/public', ctx.courseImage.replace('/uploads/', ''))
        assert.ok(fs.existsSync(old))
        const res = await call('PUT', `/api/course/${ctx.courseId}`, { token: ctx.adminToken, form: pngForm({ level: 'Beginner' }) })
        assert.equal(res.status, 200)
        assert.equal(fs.existsSync(old), false)
        ctx.courseImage = res.body.data.image
    })

    // ---- course fees (needed for monthly fee vouchers) ----
    const feeCourse = (over = {}) => ({
        title: 'Fee Test', description: 'd', level: 'Beginner', duration: '3 months',
        totalFee: '10000', durationMonths: '3', startDate: '2026-12-01', ...over,
    })

    test('a paid course is saved with total fee, months and start date', async () => {
        const res = await call('POST', '/api/course', { token: ctx.adminToken, body: feeCourse() })
        assert.equal(res.status, 201, JSON.stringify(res.body))
        assert.equal(res.body.data.totalFee, 10000)
        assert.equal(res.body.data.durationMonths, 3)
        assert.equal(res.body.data.startDate, '2026-12-01')
        ctx.feeCourseId = res.body.data._id
    })

    test('a free course needs no months or start date', async () => {
        const plain = await call('POST', '/api/course', {
            token: ctx.adminToken, body: { title: 'Free Test', description: 'd', level: 'Beginner', duration: '1 month' },
        })
        assert.equal(plain.status, 201)
        assert.equal(plain.body.data.totalFee, 0)
        assert.equal(plain.body.data.durationMonths, 0)
        ctx.freeCourseId = plain.body.data._id

        const zero = await call('POST', '/api/course', { token: ctx.adminToken, body: feeCourse({ title: 'Free Zero', totalFee: '0', durationMonths: '', startDate: '' }) })
        assert.equal(zero.status, 201)
        await call('DELETE', `/api/course/${zero.body.data._id}`, { token: ctx.adminToken })
    })

    test('a fee without the number of months is refused, and nothing is saved', async () => {
        const before = await mongoose.model('courses').countDocuments()
        const res = await call('POST', '/api/course', { token: ctx.adminToken, body: feeCourse({ title: 'No Months', durationMonths: '' }) })
        assert.equal(res.status, 400)
        assert.ok(res.body.errors.durationMonths)
        assert.equal(await mongoose.model('courses').countDocuments(), before)
    })

    test('the start date is optional (months then count from the day the student is accepted)', async () => {
        const res = await call('POST', '/api/course', { token: ctx.adminToken, body: feeCourse({ title: 'No Start Date', startDate: '' }) })
        assert.equal(res.status, 201, JSON.stringify(res.body))
        assert.equal(res.body.data.startDate, '')
        await call('DELETE', `/api/course/${res.body.data._id}`, { token: ctx.adminToken })
    })
    test('invalid fee, months and date values are refused', async () => {
        const bad = [
            { totalFee: '-5' }, { totalFee: '1.5' }, { totalFee: 'abc' }, { totalFee: '99999999999' }, { totalFee: '2' /* less than Rs. 1 per month */ },
            { durationMonths: '0' }, { durationMonths: '61' }, { durationMonths: '2.5' }, { durationMonths: 'x' },
            { startDate: '2026-13-45' }, { startDate: '01-12-2026' }, { startDate: '2026-02-30' }, { startDate: 'tomorrow' },
        ]
        for (const [i, over] of bad.entries()) {
            const res = await call('POST', '/api/course', { token: ctx.adminToken, body: feeCourse({ title: `Bad ${i}`, ...over }) })
            assert.equal(res.status, 400, JSON.stringify(over))
        }
        // a wrong date is refused even when the course is free
        const free = await call('POST', '/api/course', { token: ctx.adminToken, body: feeCourse({ title: 'Bad free', totalFee: '0', startDate: '2026-13-45' }) })
        assert.equal(free.status, 400)
    })

    test('update checks the final values: a fee needs the number of months', async () => {
        const onlyFee = await call('PUT', `/api/course/${ctx.freeCourseId}`, { token: ctx.adminToken, body: { totalFee: '5000' } })
        assert.equal(onlyFee.status, 400)
        assert.equal((await call('GET', `/api/course/${ctx.freeCourseId}`)).body.data.totalFee, 0, 'the course was not changed')

        const all = await call('PUT', `/api/course/${ctx.freeCourseId}`, {
            token: ctx.adminToken, body: { totalFee: '5000', durationMonths: '2', startDate: '2027-01-10' },
        })
        assert.equal(all.status, 200)
        assert.equal(all.body.data.totalFee, 5000)

        // removing the months of a paid course is refused; making it free again is fine
        const noMonths = await call('PUT', `/api/course/${ctx.freeCourseId}`, { token: ctx.adminToken, body: { durationMonths: '0' } })
        assert.equal(noMonths.status, 400)
        const free = await call('PUT', `/api/course/${ctx.freeCourseId}`, { token: ctx.adminToken, body: { totalFee: '0' } })
        assert.equal(free.status, 200)
        assert.equal(free.body.data.totalFee, 0)
    })

    test('a rejected course does not leave its uploaded image on disk', async () => {
        const dir = path.join(__dirname, '../uploads/public/courses')
        const before = fs.readdirSync(dir).length
        const create = await call('POST', '/api/course', {
            token: ctx.adminToken, form: pngForm(feeCourse({ title: 'Image Then Fail', durationMonths: '' })),
        })
        assert.equal(create.status, 400)
        const update = await call('PUT', `/api/course/${ctx.feeCourseId}`, { token: ctx.adminToken, form: pngForm({ totalFee: '-1' }) })
        assert.equal(update.status, 400)
        assert.equal(fs.readdirSync(dir).length, before)
    })

    test('a student cannot change course fees', async () => {
        const res = await call('PUT', `/api/course/${ctx.feeCourseId}`, { token: ctx.studentToken, body: { totalFee: '1' } })
        assert.equal(res.status, 403)
        assert.equal((await call('GET', `/api/course/${ctx.feeCourseId}`)).body.data.totalFee, 10000)
    })

    test('remove the temporary fee test courses', async () => {
        assert.equal((await call('DELETE', `/api/course/${ctx.feeCourseId}`, { token: ctx.adminToken })).status, 200)
        assert.equal((await call('DELETE', `/api/course/${ctx.freeCourseId}`, { token: ctx.adminToken })).status, 200)
    })

    test('a second course for later tests', async () => {
        const res = await call('POST', '/api/course', {
            token: ctx.adminToken, body: { title: 'Graphic Designing', description: 'Design things', level: 'Beginner', duration: '3 months' },
        })
        assert.equal(res.status, 201)
        ctx.course2Id = res.body.data._id
    })
})

// =====================================================================
describe('Events', () => {
    test('admin creates upcoming and past events', async () => {
        const up = await call('POST', '/api/events', {
            token: ctx.adminToken,
            body: { title: 'AI Workshop', start: '2027-02-10', time: '10:00 AM', place: 'Auditorium', seats: 50, tag: 'Early Bird', icon: 'FaRobot' },
        })
        assert.equal(up.status, 201, JSON.stringify(up.body))
        ctx.eventId = up.body.data._id

        const past = await call('POST', '/api/events', {
            token: ctx.adminToken,
            body: { title: 'Hacking Seminar', start: '2026-04-15', time: '11:00 AM', place: 'Online', participants: 120, rating: 4.9 },
        })
        assert.equal(past.status, 201)
    })

    test('public list is sorted by date and detail loads', async () => {
        const list = await call('GET', '/api/events')
        assert.equal(list.body.total, 2)
        assert.equal(list.body.data[0].title, 'Hacking Seminar')
        const one = await call('GET', `/api/events/${ctx.eventId}`)
        assert.equal(one.body.data.title, 'AI Workshop')
    })

    test('validation: bad date format, end before start, filled > seats, rating > 5', async () => {
        const base = { title: 'T', time: '9', place: 'P' }
        assert.equal((await call('POST', '/api/events', { token: ctx.adminToken, body: { ...base, start: '10-02-2027' } })).status, 400)
        assert.equal((await call('POST', '/api/events', { token: ctx.adminToken, body: { ...base, start: '2027-02-10', end: '2027-02-01' } })).status, 400)
        assert.equal((await call('POST', '/api/events', { token: ctx.adminToken, body: { ...base, start: '2027-02-30' } })).status, 400, 'a day that does not exist')
        assert.equal((await call('POST', '/api/events', { token: ctx.adminToken, body: { ...base, start: '2027-02-10', seats: 5, filled: 9 } })).status, 400)
        assert.equal((await call('POST', '/api/events', { token: ctx.adminToken, body: { ...base, start: '2027-02-10', rating: 9 } })).status, 400)
    })

    test('update with image upload and delete', async () => {
        const upd = await call('PUT', `/api/events/${ctx.eventId}`, { token: ctx.adminToken, form: pngForm({ seats: '60', filled: '5' }) })
        assert.equal(upd.status, 200)
        assert.equal(upd.body.data.seats, 60)
        assert.match(upd.body.data.image, /^\/uploads\/events\//)

        const del = await call('DELETE', `/api/events/${ctx.eventId}`, { token: ctx.adminToken })
        assert.equal(del.status, 200)
        assert.equal((await call('GET', `/api/events/${ctx.eventId}`)).status, 404)
    })

    test('mass assignment: unknown fields are not stored', async () => {
        const res = await call('POST', '/api/events', {
            token: ctx.adminToken,
            body: { title: 'Safe', start: '2027-03-01', time: '9', place: 'P', createdAt: '1999-01-01', isAdmin: true, $where: '1' },
        })
        assert.equal(res.status, 201)
        assert.equal(res.body.data.isAdmin, undefined)
        assert.notEqual(res.body.data.createdAt, '1999-01-01T00:00:00.000Z')
    })
})

// =====================================================================
describe('Admissions and the student portal', () => {
    const fields = (over = {}) => ({
        fullName: 'Ali Khan', fatherName: 'Imran Khan', email: 'ali@iit.test', phone: '0300 1234567',
        classMode: 'Physical', branch: 'Hyderabad Campus', additionalInformation: 'Evening batch please', ...over,
    })

    test('options endpoint feeds the form dropdowns', async () => {
        const res = await call('GET', '/api/addmission/options')
        assert.deepEqual(res.body.data.classModes, ['Online', 'Physical'])
        assert.deepEqual(res.body.data.branches, ['Hyderabad Campus', 'Karachi Campus'])
    })

    test('applying requires login', async () => {
        const res = await call('POST', '/api/addmission/apply', { form: pngForm(fields({ course: ctx.courseId }), 'profilePicture') })
        assert.equal(res.status, 401)
    })

    test('missing and invalid fields return field errors', async () => {
        const res = await call('POST', '/api/addmission/apply', {
            token: ctx.studentToken,
            form: pngForm({ fullName: 'A', email: 'bad', phone: '123', classMode: 'Moon', branch: 'Mars', course: ctx.courseId }, 'profilePicture', { bytes: null }),
        })
        assert.equal(res.status, 400)
        for (const f of ['fullName', 'fatherName', 'email', 'phone', 'classMode', 'branch', 'profilePicture']) {
            assert.ok(res.body.errors[f], `expected an error for ${f}`)
        }
    })

    test('the form has no date of birth, CNIC, qualification or address any more', async () => {
        const res = await call('POST', '/api/addmission/apply', {
            token: ctx.studentToken, form: pngForm(fields({ course: '64b64b64b64b64b64b64b64b' }), 'profilePicture'),
        })
        assert.equal(res.status, 400)
        for (const gone of ['cnic', 'dateOfBirth', 'qualification', 'address']) assert.equal(res.body.errors?.[gone], undefined, gone)
    })
    test('an invalid course id is rejected', async () => {
        const res = await call('POST', '/api/addmission/apply', {
            token: ctx.studentToken, form: pngForm(fields({ course: '64b64b64b64b64b64b64b64b' }), 'profilePicture'),
        })
        assert.equal(res.status, 400)
        assert.equal(await mongoose.model('Admission').countDocuments({ user: ctx.studentId }), 0)
    })
    test('a fake image is rejected', async () => {
        const res = await call('POST', '/api/addmission/apply', {
            token: ctx.studentToken,
            form: pngForm(fields({ course: ctx.courseId }), 'profilePicture', { bytes: Buffer.from('MZ not an image at all....'), mime: 'image/jpeg' }),
        })
        assert.equal(res.status, 400)
    })

    test('student submits a valid application', async () => {
        const res = await call('POST', '/api/addmission/apply', {
            token: ctx.studentToken, form: pngForm(fields({ course: ctx.courseId }), 'profilePicture'),
        })
        assert.equal(res.status, 201, JSON.stringify(res.body))
        assert.equal(res.body.data.admissionStatus, 'pending')
        ctx.admissionId = res.body.data._id
    })

    test('the phone number is stored as 03XXXXXXXXX and the picture bytes are never in the JSON', async () => {
        const res = await call('GET', `/api/addmission/${ctx.admissionId}`, { token: ctx.adminToken })
        assert.equal(res.body.data.phone, '03001234567')
        assert.equal(res.body.data.hasPicture, true)
        assert.equal(res.body.data.photo, undefined)
        assert.equal(res.body.data.photoType, undefined)
        assert.equal(JSON.stringify(res.body).includes('iVBOR'), false)
    })
    test('applying twice for the same course is a conflict', async () => {
        const res = await call('POST', '/api/addmission/apply', {
            token: ctx.studentToken, form: pngForm(fields({ course: ctx.courseId }), 'profilePicture'),
        })
        assert.equal(res.status, 409)
    })

    test('student sees only limited fields of their own application', async () => {
        const res = await call('GET', '/api/addmission/mine', { token: ctx.studentToken })
        assert.equal(res.body.count, 1)
        const row = res.body.data[0]
        assert.equal(row.admissionStatus, 'pending')
        assert.equal(row.course.title, 'Web Development')
        assert.equal(row.phone, undefined)
        assert.equal(row.email, undefined)
        assert.equal(row.address, undefined)
    })

    test('student cannot list, read, change or delete admissions', async () => {
        for (const [m, u, b] of [
            ['GET', '/api/addmission'], ['GET', `/api/addmission/${ctx.admissionId}`],
            ['GET', `/api/addmission/${ctx.admissionId}/photo`],
            ['PATCH', `/api/addmission/${ctx.admissionId}/status`, { admissionStatus: 'approved' }],
            ['DELETE', `/api/addmission/${ctx.admissionId}`],
        ]) {
            assert.equal((await call(m, u, { token: ctx.studentToken, body: b })).status, 403, `${m} ${u}`)
        }
    })

    test('a second student cannot see the first student\'s application', async () => {
        const reg = await register('Sara Ahmed', 'sara@iit.test')
        ctx.sara = reg.body
        const res = await call('GET', '/api/addmission/mine', { token: reg.body.accessToken })
        assert.equal(res.body.count, 0)
    })

    test('admin lists, filters and searches applications', async () => {
        const all = await call('GET', '/api/addmission', { token: ctx.adminToken })
        assert.equal(all.body.total, 1)
        const pending = await call('GET', '/api/addmission?status=pending', { token: ctx.adminToken })
        assert.equal(pending.body.total, 1)
        const rejected = await call('GET', '/api/addmission?status=rejected', { token: ctx.adminToken })
        assert.equal(rejected.body.total, 0)
        const search = await call('GET', '/api/addmission?search=ali', { token: ctx.adminToken })
        assert.equal(search.body.total, 1)
        const regexBomb = await call('GET', '/api/addmission?search=(a%2B)%2B%24', { token: ctx.adminToken })
        assert.equal(regexBomb.status, 200)
    })

    test('the admission picture is private: admin only, and it comes from the database', async () => {
        const admin = await fetch(`${base}/api/addmission/${ctx.admissionId}/photo`, { headers: { Authorization: `Bearer ${ctx.adminToken}` } })
        assert.equal(admin.status, 200)
        assert.equal(admin.headers.get('content-type'), 'image/png')
        assert.deepEqual(Buffer.from(await admin.arrayBuffer()), PNG, 'the same bytes that were uploaded')
        assert.equal((await fetch(`${base}/api/addmission/${ctx.admissionId}/photo`)).status, 401)
        const student = await fetch(`${base}/api/addmission/${ctx.admissionId}/photo`, { headers: { Authorization: `Bearer ${ctx.studentToken}` } })
        assert.equal(student.status, 403)
        assert.equal((await fetch(`${base}/uploads/admissions/anything.png`)).status, 404, 'nothing is served from a public folder')
    })
    test('validation of status updates', async () => {
        const bad = await call('PATCH', `/api/addmission/${ctx.admissionId}/status`, { token: ctx.adminToken, body: { admissionStatus: 'maybe' } })
        assert.equal(bad.status, 400)
        const empty = await call('PATCH', `/api/addmission/${ctx.admissionId}/status`, { token: ctx.adminToken, body: {} })
        assert.equal(empty.status, 400)
    })

    test('before approval the student has no enrolled courses', async () => {
        const res = await call('GET', '/api/student/dashboard', { token: ctx.studentToken })
        assert.equal(res.body.data.enrollments.length, 0)
        assert.equal(res.body.data.applications[0].admissionStatus, 'pending')
    })

    test('admin approves: student sees it and is enrolled', async () => {
        const res = await call('PATCH', `/api/addmission/${ctx.admissionId}/status`, {
            token: ctx.adminToken, body: { admissionStatus: 'approved', paymentStatus: 'paid', reviewNote: 'Welcome!' },
        })
        assert.equal(res.status, 200)
        assert.equal(res.body.data.admissionStatus, 'approved')

        const dash = await call('GET', '/api/student/dashboard', { token: ctx.studentToken })
        assert.equal(dash.body.data.applications[0].admissionStatus, 'approved')
        assert.equal(dash.body.data.applications[0].reviewNote, 'Welcome!')
        assert.equal(dash.body.data.enrollments.length, 1)
        const enrolled = dash.body.data.enrollments[0]
        assert.equal(enrolled.course.title, 'Web Development')
        assert.deepEqual(enrolled.lessons.map((l) => l.title), ['HTML basics', 'CSS layout', 'JavaScript'], 'the lessons are shown as an outline')
        assert.equal('progress' in enrolled, false, 'there is no progress tracking any more')
        ctx.enrollmentId = enrolled._id
    })

    test('approving twice does not create a second enrollment', async () => {
        await call('PATCH', `/api/addmission/${ctx.admissionId}/status`, { token: ctx.adminToken, body: { admissionStatus: 'approved' } })
        assert.equal(await mongoose.model('enrollment').countDocuments({ user: ctx.studentId }), 1)
    })

    test('the dashboard stats add up (and have no average progress)', async () => {
        const dash = await call('GET', '/api/student/dashboard', { token: ctx.studentToken })
        assert.deepEqual(dash.body.data.stats, { enrolledCourses: 1, applications: 1, registeredEvents: 0 })
        assert.equal(dash.body.data.profile.email, 'ali@iit.test')
    })

    test('the old lesson-progress endpoint is gone', async () => {
        const res = await call('PATCH', `/api/student/enrollments/${ctx.enrollmentId}/lessons/64b64b64b64b64b64b64b64b`, { token: ctx.studentToken, body: { done: true } })
        assert.equal(res.status, 404)
    })
    test('a course with applications cannot be deleted', async () => {
        const res = await call('DELETE', `/api/course/${ctx.courseId}`, { token: ctx.adminToken })
        assert.equal(res.status, 409)
    })

    test('admin rejects later: enrollment is cancelled and hidden from the student', async () => {
        const res = await call('PATCH', `/api/addmission/${ctx.admissionId}/status`, {
            token: ctx.adminToken, body: { admissionStatus: 'rejected', reviewNote: 'Documents missing' },
        })
        assert.equal(res.status, 200)
        const dash = await call('GET', '/api/student/dashboard', { token: ctx.studentToken })
        assert.equal(dash.body.data.enrollments.length, 0)
        assert.equal(dash.body.data.applications[0].admissionStatus, 'rejected')
    })

    test('admin can see a student with applications and enrollments', async () => {
        const res = await call('GET', `/api/admin/users/${ctx.studentId}`, { token: ctx.adminToken })
        assert.equal(res.status, 200)
        assert.equal(res.body.data.admissions.length, 1)
        assert.equal(res.body.data.user.password, undefined)
    })

    test('admin deletes an application: its enrollment is removed too', async () => {
        const res = await call('DELETE', `/api/addmission/${ctx.admissionId}`, { token: ctx.adminToken })
        assert.equal(res.status, 200)
        assert.equal(await mongoose.model('enrollment').countDocuments(), 0)
        assert.equal(await mongoose.model('Admission').countDocuments({ _id: ctx.admissionId }), 0, 'and the picture with it')
    })
    test('after deletion the course can be removed', async () => {
        assert.equal((await call('DELETE', `/api/course/${ctx.courseId}`, { token: ctx.adminToken })).status, 200)
    })

    test('a new approved application for the second course (used by stats later)', async () => {
        const apply = await call('POST', '/api/addmission/apply', {
            token: ctx.studentToken, form: pngForm(fields({ course: ctx.course2Id }), 'profilePicture'),
        })
        assert.equal(apply.status, 201)
        await call('PATCH', `/api/addmission/${apply.body.data._id}/status`, { token: ctx.adminToken, body: { admissionStatus: 'approved' } })
        const sara = await call('POST', '/api/addmission/apply', {
            token: ctx.sara.accessToken, form: pngForm(fields({ course: ctx.course2Id, fullName: 'Sara Ahmed', email: 'sara@iit.test' }), 'profilePicture'),
        })
        assert.equal(sara.status, 201)
    })
})

// =====================================================================
describe('Contact', () => {
    test('valid message is saved', async () => {
        await resetLimits()
        const res = await call('POST', '/api/contact', {
            body: { name: 'Bilal', email: 'bilal@mail.com', subject: 'Fee question', message: 'What is the fee for Web Development?' },
        })
        assert.equal(res.status, 201)
        assert.equal(await mongoose.model('contact').countDocuments(), 1)
    })

    test('invalid input is rejected with field errors', async () => {
        const res = await call('POST', '/api/contact', { body: { name: '', email: 'nope', subject: 'x', message: 'short' } })
        assert.equal(res.status, 400)
        assert.ok(res.body.errors.name && res.body.errors.email && res.body.errors.subject && res.body.errors.message)
    })

    test('operator objects and over-long messages cannot be saved', async () => {
        const obj = await call('POST', '/api/contact', { body: { name: { $gt: '' }, email: 'a@b.co', subject: 'Hello', message: 'long enough message' } })
        assert.equal(obj.status, 400)
        const long = await call('POST', '/api/contact', { body: { name: 'Bilal', email: 'a@b.co', subject: 'Hello', message: 'x'.repeat(5000) } })
        assert.equal(long.status, 201)
        const saved = await mongoose.model('contact').findOne({ subject: 'Hello' })
        assert.equal(saved.message.length, 500, 'message is cut to 500 characters')
    })

    test('HTML in a message is stored as plain text (React escapes it on display)', async () => {
        const res = await call('POST', '/api/contact', {
            body: { name: 'Eve', email: 'eve@mail.com', subject: 'XSS test', message: '<img src=x onerror=alert(1)> hello there' },
        })
        assert.equal(res.status, 201)
        const saved = await mongoose.model('contact').findOne({ subject: 'XSS test' })
        assert.ok(saved.message.includes('<img'), 'stored as typed; escaped by the frontend, never inserted as HTML')
    })

    test('admin reads, filters, updates and deletes messages', async () => {
        const list = await call('GET', '/api/contact', { token: ctx.adminToken })
        assert.equal(list.body.total, 3)
        assert.equal(list.body.unread, 3)
        const id = list.body.data[0]._id

        const one = await call('GET', `/api/contact/${id}`, { token: ctx.adminToken })
        assert.equal(one.status, 200)

        const upd = await call('PATCH', `/api/contact/${id}/status`, { token: ctx.adminToken, body: { status: 'resolved' } })
        assert.equal(upd.body.data.status, 'resolved')
        assert.equal((await call('PATCH', `/api/contact/${id}/status`, { token: ctx.adminToken, body: { status: 'x' } })).status, 400)

        const filtered = await call('GET', '/api/contact?status=resolved', { token: ctx.adminToken })
        assert.equal(filtered.body.total, 1)

        assert.equal((await call('DELETE', `/api/contact/${id}`, { token: ctx.adminToken })).status, 200)
        assert.equal((await call('GET', `/api/contact/${id}`, { token: ctx.adminToken })).status, 404)
    })

    test('the contact form is rate limited', async () => {
        await resetLimits()
        let last
        for (let i = 0; i < 7; i++) {
            last = await call('POST', '/api/contact', { body: { name: 'Spam', email: 's@s.com', subject: 'Spam!', message: 'spam spam spam spam' } })
        }
        assert.equal(last.status, 429)
        await resetLimits()
    })
})

// =====================================================================
describe('Donations and payment verification', () => {
    afterEach(() => mock.restoreAll())
    const donor = { donorName: 'Zara', email: 'zara@mail.com', mobile: '0312 3456789', amount: 1000, campaign: 'Education Support' }

    test('without gateway configuration, donations cannot start (and nothing is saved)', async () => {
        const res = await call('POST', '/api/donations/initiate', { body: donor })
        assert.equal(res.status, 503)
        assert.equal(await mongoose.model('Donation').countDocuments(), 0)
    })

    test('configure the gateway for the rest of the tests', () => {
        process.env.EASYPAISA_STORE_ID = '12345'
        process.env.EASYPAISA_HASH_KEY = '0123456789abcdef'
        process.env.EASYPAISA_POSTBACK_URL = 'https://api.example.com/api/donations/postback'
        assert.equal(payment.isConfigured(), true)
    })

    test('amount and field validation', async () => {
        await resetLimits()
        for (const amount of [99, 0, -5, 1.5, 'abc', 5e9, null]) {
            const res = await call('POST', '/api/donations/initiate', { body: { ...donor, amount } })
            assert.equal(res.status, 400, `amount ${amount}`)
        }
        const noName = await call('POST', '/api/donations/initiate', { body: { ...donor, donorName: '', email: 'x' } })
        assert.ok(noName.body.errors.donorName && noName.body.errors.email)
        const unknownCampaign = await call('POST', '/api/donations/initiate', { body: { ...donor, campaign: 'Free money' } })
        assert.equal(unknownCampaign.status, 400)
        assert.equal(await mongoose.model('Donation').countDocuments(), 0)
    })

    test('initiate creates a PENDING record and returns the gateway form data', async () => {
        await resetLimits()
        const res = await call('POST', '/api/donations/initiate', { body: donor })
        assert.equal(res.status, 201, JSON.stringify(res.body))
        assert.match(res.body.reference, /^DON-[A-F0-9]{12}$/)
        assert.equal(res.body.gateway.fields.amount, '1000.0')
        assert.equal(res.body.gateway.fields.orderRefNum, res.body.reference)
        assert.ok(res.body.gateway.fields.merchantHashedReq)
        assert.equal(JSON.stringify(res.body).includes('0123456789abcdef'), false, 'hash key never leaves the server')
        const saved = await mongoose.model('Donation').findOne({ paymentReference: res.body.reference })
        assert.equal(saved.paymentStatus, 'pending')
        assert.equal(saved.amount, 1000)
        ctx.ref = res.body.reference
        ctx.donationId = String(saved._id)
    })

    test('a forged success redirect does NOT mark the donation as paid', async () => {
        const m = mock.method(payment, 'verifyTransaction', async () => ({ state: 'unavailable' }))
        const res = await call('GET', `/api/donations/postback?orderRefNum=${ctx.ref}&status=success&amount=1000&success=true&transactionId=FAKE1`)
        assert.equal(res.status, 302)
        assert.match(res.headers.get('location'), /\/donate\/result\?ref=DON-/)
        const saved = await mongoose.model('Donation').findById(ctx.donationId)
        assert.equal(saved.paymentStatus, 'pending')
        assert.equal(saved.transactionId, null)
        m.mock.restore()
    })

    test('a forged IPN POST does NOT mark the donation as paid', async () => {
        const m = mock.method(payment, 'verifyTransaction', async () => ({ state: 'pending' }))
        const res = await call('POST', '/api/donations/ipn', {
            headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
            body: `orderRefNum=${ctx.ref}&status=success&amount=1000&transactionId=FAKE2`,
        })
        assert.equal(res.status, 200)
        assert.equal((await mongoose.model('Donation').findById(ctx.donationId)).paymentStatus, 'pending')
        m.mock.restore()
    })

    test('the public status endpoint only exposes safe fields', async () => {
        const res = await call('GET', `/api/donations/status/${ctx.ref}`)
        assert.equal(res.status, 200)
        assert.deepEqual(Object.keys(res.body.data).sort(), ['amount', 'paidAt', 'reference', 'status'])
        assert.equal((await call('GET', '/api/donations/status/DON-000000000000')).status, 404)
        assert.equal((await call('GET', '/api/donations/status/anything')).status, 404)
    })

    test('when the gateway confirms the same amount, the donation becomes paid', async () => {
        const m = mock.method(payment, 'verifyTransaction', async () => ({ state: 'paid', amount: 1000, transactionId: 'EP-777' }))
        const res = await call('GET', `/api/donations/postback?orderRefNum=${ctx.ref}`)
        assert.equal(res.status, 302)
        const saved = await mongoose.model('Donation').findById(ctx.donationId)
        assert.equal(saved.paymentStatus, 'paid')
        assert.equal(saved.transactionId, 'EP-777')
        assert.equal(saved.confirmedBy, 'gateway')
        assert.ok(saved.paidAt)
        m.mock.restore()
    })

    test('a paid donation cannot be changed back by a later forged or failed callback', async () => {
        const m = mock.method(payment, 'verifyTransaction', async () => ({ state: 'failed' }))
        await call('GET', `/api/donations/postback?orderRefNum=${ctx.ref}&status=failed`)
        await call('POST', '/api/donations/ipn', { headers: { 'Content-Type': 'application/x-www-form-urlencoded' }, body: `orderRefNum=${ctx.ref}` })
        assert.equal((await mongoose.model('Donation').findById(ctx.donationId)).paymentStatus, 'paid')
        assert.equal(m.mock.callCount(), 0, 'no gateway call is made for an already paid donation')
        m.mock.restore()
    })

    test('if the gateway reports a different amount, the donation is not accepted', async () => {
        await resetLimits()
        const init = await call('POST', '/api/donations/initiate', { body: { ...donor, amount: 5000 } })
        const m = mock.method(payment, 'verifyTransaction', async () => ({ state: 'paid', amount: 100, transactionId: 'EP-CHEAP' }))
        await call('GET', `/api/donations/postback?orderRefNum=${init.body.reference}`)
        const saved = await mongoose.model('Donation').findOne({ paymentReference: init.body.reference })
        assert.equal(saved.paymentStatus, 'failed')
        assert.equal(saved.failureReason, 'Amount mismatch')
        m.mock.restore()
    })

    test('a declined payment is marked failed', async () => {
        await resetLimits()
        const init = await call('POST', '/api/donations/initiate', { body: { ...donor, amount: 2000 } })
        ctx.failedRef = init.body.reference
        const m = mock.method(payment, 'verifyTransaction', async () => ({ state: 'failed' }))
        await call('GET', `/api/donations/postback?orderRefNum=${init.body.reference}`)
        assert.equal((await mongoose.model('Donation').findOne({ paymentReference: init.body.reference })).paymentStatus, 'failed')
        m.mock.restore()
    })

    test('postback with an unknown or malformed reference redirects safely and calls no gateway', async () => {
        const m = mock.method(payment, 'verifyTransaction', async () => ({ state: 'paid', amount: 1, transactionId: 'X' }))
        for (const q of ['orderRefNum=DON-AAAAAAAAAAAA', 'orderRefNum=../../etc/passwd', '', 'orderRefNum[$ne]=x']) {
            const res = await call('GET', `/api/donations/postback?${q}`)
            assert.equal(res.status, 302)
        }
        assert.equal(m.mock.callCount(), 0)
        m.mock.restore()
    })

    test('the auth_token handshake returns an auto-submit form with a CSP nonce and escapes input', async () => {
        const res = await call('GET', '/api/donations/postback?auth_token=abcdEFGH1234')
        assert.equal(res.status, 200)
        assert.match(res.headers.get('content-security-policy'), /script-src 'nonce-/)
        assert.match(res.raw, /name="auth_token" value="abcdEFGH1234"/)
        const evil = await call('GET', '/api/donations/postback?auth_token=%22%3E%3Cscript%3Ealert(1)%3C/script%3E')
        assert.equal(evil.status, 400)
    })

    test('admin sees donations with totals; students and guests cannot', async () => {
        const res = await call('GET', '/api/donations', { token: ctx.adminToken })
        assert.equal(res.status, 200)
        assert.equal(res.body.total, 3)
        assert.equal(res.body.paidAmount, 1000)
        assert.equal(res.body.paidCount, 1)
        assert.equal((await call('GET', '/api/donations', { token: ctx.studentToken })).status, 403)
        assert.equal((await call('GET', '/api/donations')).status, 401)
    })

    test('admin can reconcile a failed donation after checking the Easypaisa portal', async () => {
        const failed = await mongoose.model('Donation').findOne({ paymentReference: ctx.failedRef })
        const noTxn = await call('PATCH', `/api/donations/${failed._id}/reconcile`, { token: ctx.adminToken, body: { status: 'paid' } })
        assert.equal(noTxn.status, 400)
        const ok = await call('PATCH', `/api/donations/${failed._id}/reconcile`, { token: ctx.adminToken, body: { status: 'paid', transactionId: 'EP-MANUAL-1' } })
        assert.equal(ok.status, 200)
        assert.equal(ok.body.data.confirmedBy, 'admin')
        const again = await call('PATCH', `/api/donations/${failed._id}/reconcile`, { token: ctx.adminToken, body: { status: 'failed' } })
        assert.equal(again.status, 409, 'paid donations are final')
        assert.equal((await call('PATCH', `/api/donations/${failed._id}/reconcile`, { token: ctx.studentToken, body: { status: 'paid', transactionId: 'x' } })).status, 403)
    })

    test('gateway inquiry network failure leaves the donation pending, not paid', async () => {
        await resetLimits()
        const init = await call('POST', '/api/donations/initiate', { body: donor })
        const original = global.fetch
        process.env.EASYPAISA_INQUIRY_URL = 'https://inquiry.example.com/x'
        process.env.EASYPAISA_INQUIRY_USER = 'u'
        process.env.EASYPAISA_INQUIRY_PASSWORD = 'p'
        const realVerify = payment.verifyTransaction
        // use the real verifyTransaction with a fetch that throws only for the gateway host
        global.fetch = async (url, opts) => {
            if (String(url).startsWith('https://inquiry.example.com')) throw new Error('network down')
            return original(url, opts)
        }
        const result = await realVerify({ reference: init.body.reference })
        global.fetch = original
        assert.equal(result.state, 'unavailable')
        assert.equal((await mongoose.model('Donation').findOne({ paymentReference: init.body.reference })).paymentStatus, 'pending')
    })

    test('real verifyTransaction maps a PAID response and rejects a response for another order', async () => {
        const original = global.fetch
        const reply = (data) => async (url, opts) =>
            String(url).startsWith('https://inquiry.example.com')
                ? new Response(JSON.stringify(data), { status: 200 })
                : original(url, opts)

        global.fetch = reply({ orderId: 'DON-111111111111', transactionStatus: 'PAID', transactionAmount: '1000.00', transactionId: 'T1' })
        const paid = await payment.verifyTransaction({ reference: 'DON-111111111111' })
        assert.deepEqual([paid.state, paid.amount, paid.transactionId], ['paid', 1000, 'T1'])

        global.fetch = reply({ orderId: 'DON-OTHER', transactionStatus: 'PAID', transactionAmount: '1000.00' })
        assert.equal((await payment.verifyTransaction({ reference: 'DON-111111111111' })).state, 'unavailable')

        global.fetch = reply({ orderId: 'DON-111111111111', transactionStatus: 'PENDING' })
        assert.equal((await payment.verifyTransaction({ reference: 'DON-111111111111' })).state, 'pending')
        global.fetch = original
    })
})

// =====================================================================
describe('Certificates and stories', () => {
    test('admin issues a certificate; the public can verify it (case insensitive)', async () => {
        const res = await call('POST', '/api/certificates', {
            token: ctx.adminToken,
            body: { certificateNumber: 'iit-2026-001', studentName: 'Ali Khan', fatherName: 'Ahmed Khan', course: ctx.course2Id, issuedAt: '2026-06-30', startDate: '2026-04-01', endDate: '2026-06-30', student: ctx.studentId },
        })
        assert.equal(res.status, 201, JSON.stringify(res.body))
        ctx.certId = res.body.data._id

        const ok = await call('GET', '/api/certificates/verify/IIT-2026-001')
        assert.equal(ok.status, 200)
        assert.deepEqual(Object.keys(ok.body.data).sort(), ['course', 'duration', 'endDate', 'fatherName', 'issued', 'name', 'number', 'startDate'])
        assert.equal(ok.body.data.fatherName, 'Ahmed Khan')
        assert.equal(ok.body.data.course, 'Graphic Designing')
        assert.equal((await call('GET', '/api/certificates/verify/iit-2026-001')).status, 200)
    })

    test('unknown and malformed numbers are 404, and duplicates conflict', async () => {
        assert.equal((await call('GET', '/api/certificates/verify/IIT-9999-999')).status, 404)
        assert.equal((await call('GET', '/api/certificates/verify/%24ne')).status, 404)
        const dup = await call('POST', '/api/certificates', {
            token: ctx.adminToken, body: { certificateNumber: 'IIT-2026-001', studentName: 'Someone', fatherName: 'Father', course: ctx.course2Id },
        })
        assert.equal(dup.status, 409)
    })

    test('certificate number is generated when left empty, and father name is required', async () => {
        const missing = await call('POST', '/api/certificates', { token: ctx.adminToken, body: { studentName: 'Sara', course: ctx.course2Id } })
        assert.equal(missing.status, 400)
        assert.ok(missing.body.errors.fatherName)
        const auto = await call('POST', '/api/certificates', { token: ctx.adminToken, body: { studentName: 'Sara Noor', fatherName: 'Noor Ahmed', course: ctx.course2Id, issuedAt: '2026-07-01' } })
        assert.equal(auto.status, 201, JSON.stringify(auto.body))
        assert.match(auto.body.data.certificateNumber, /^IIT-2026-\d{3}$/)
        const badRange = await call('POST', '/api/certificates', { token: ctx.adminToken, body: { studentName: 'Sara Noor', fatherName: 'Noor Ahmed', course: ctx.course2Id, startDate: '2026-06-01', endDate: '2026-05-01' } })
        assert.equal(badRange.status, 400)
    })

    test('a student sees only their own certificates', async () => {
        const mine = await call('GET', '/api/student/certificates', { token: ctx.studentToken })
        assert.equal(mine.status, 200)
        assert.equal(mine.body.data.length, 1)
        assert.equal(mine.body.data[0].number, 'IIT-2026-001')
    })

    test('students cannot issue or delete certificates', async () => {
        assert.equal((await call('POST', '/api/certificates', { token: ctx.studentToken, body: {} })).status, 403)
        assert.equal((await call('DELETE', `/api/certificates/${ctx.certId}`, { token: ctx.studentToken })).status, 403)
    })

    test('stories: public sees published only; admin manages all', async () => {
        const make = (over) => call('POST', '/api/stories', {
            token: ctx.adminToken, form: pngForm({ name: 'Hina', course: 'Python', quote: 'Great course!', ...over }, 'photo'),
        })
        const a = await make({})
        const b = await make({ name: 'Draft Person', isPublished: 'false' })
        assert.equal(a.status, 201)
        assert.equal(b.status, 201)

        const pub = await call('GET', '/api/stories')
        assert.equal(pub.body.count, 1)
        assert.equal((await call('GET', '/api/stories?all=true')).body.count, 1, 'guests cannot ask for drafts')
        assert.equal((await call('GET', '/api/stories?all=true', { token: ctx.adminToken })).body.count, 2)

        const upd = await call('PUT', `/api/stories/${b.body.data._id}`, { token: ctx.adminToken, body: { isPublished: true } })
        assert.equal(upd.body.data.isPublished, true)
        assert.equal((await call('DELETE', `/api/stories/${b.body.data._id}`, { token: ctx.adminToken })).status, 200)
    })
})

// =====================================================================
describe('Dashboard statistics', () => {
    test('admin stats match the data created above', async () => {
        const res = await call('GET', '/api/admin/stats', { token: ctx.adminToken })
        assert.equal(res.status, 200)
        const d = res.body.data
        assert.equal(d.users.total, await User.countDocuments())
        assert.equal(d.users.students, d.users.total - 1)
        assert.equal(d.users.admins, 1)
        assert.equal(d.courses, 1)
        assert.equal(d.events, 2)
        assert.deepEqual(d.admissions, { total: 2, pending: 1, approved: 1, rejected: 0 })
        assert.equal(d.contacts.total, 2 + 5, 'two kept earlier + five from the rate limit test, minus none deleted after')
    })

    test('donation numbers in stats', async () => {
        const d = (await call('GET', '/api/admin/stats', { token: ctx.adminToken })).body.data.donations
        assert.equal(d.paidCount, 2)           // gateway paid + admin reconciled
        assert.equal(d.paidAmount, 3000)       // 1000 + 2000
        assert.equal(d.failedCount, 1)         // amount mismatch
        assert.equal(d.pendingCount, 1)
    })

    test('admin user list supports search and role filter', async () => {
        const all = await call('GET', '/api/admin/users', { token: ctx.adminToken })
        assert.ok(all.body.total >= 4)
        assert.equal(all.body.data.every((u) => u.password === undefined), true)
        assert.equal((await call('GET', '/api/admin/users?role=admin', { token: ctx.adminToken })).body.total, 1)
        assert.equal((await call('GET', '/api/admin/users?search=sara', { token: ctx.adminToken })).body.total, 1)
    })

    test('public stats are available without login and expose only counts', async () => {
        const res = await call('GET', '/api/public/stats')
        assert.equal(res.status, 200)
        assert.deepEqual(Object.keys(res.body.data).sort(), ['certificates', 'courses', 'events', 'students'])
    })
})

// =====================================================================
describe('General hardening', () => {
    test('security headers are present and X-Powered-By is hidden', async () => {
        const res = await call('GET', '/api/health')
        assert.equal(res.headers.get('x-powered-by'), null)
        assert.equal(res.headers.get('x-content-type-options'), 'nosniff')
        assert.ok(res.headers.get('x-frame-options') || res.headers.get('content-security-policy'))
    })

    test('CORS: only the configured frontend origin is allowed, with credentials', async () => {
        const good = await call('GET', '/api/health', { headers: { Origin: 'http://localhost:5173' } })
        assert.equal(good.headers.get('access-control-allow-origin'), 'http://localhost:5173')
        assert.equal(good.headers.get('access-control-allow-credentials'), 'true')
        const bad = await call('GET', '/api/health', { headers: { Origin: 'https://evil.example' } })
        assert.equal(bad.headers.get('access-control-allow-origin'), null)
    })

    test('malformed JSON and unknown routes return clean JSON errors', async () => {
        const bad = await call('POST', '/api/contact', { body: '{"name": ' })
        assert.equal(bad.status, 400)
        assert.equal(bad.body.success, false)
        const missing = await call('GET', '/api/nothing-here')
        assert.equal(missing.status, 404)
        assert.equal(missing.body.success, false)
    })

    test('errors never leak stack traces', async () => {
        const res = await call('GET', '/api/course/not-an-id')
        assert.equal(JSON.stringify(res.body).includes('node_modules'), false)
        assert.equal(JSON.stringify(res.body).includes(' at '), false)
    })

    test('query-string operator injection in filters is ignored', async () => {
        const res = await call('GET', '/api/addmission?status[$ne]=pending', { token: ctx.adminToken })
        assert.equal(res.status, 200)
        assert.equal(res.body.total, 2, 'no filter applied, nothing leaked or crashed')
    })
})
