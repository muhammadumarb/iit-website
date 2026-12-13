// Event requests: a student asks to join, an admin accepts, the seat is taken and the fee voucher appears.
// Uses its own database so it never mixes with the other test files.
const { test, describe, before, after } = require('node:test')
const assert = require('node:assert/strict')
const crypto = require('crypto')
const bcrypt = require('bcrypt')
const mongoose = require('mongoose')

process.env.NODE_ENV = 'test'
process.env.Access_TOKEN = crypto.randomBytes(32).toString('hex')
process.env.REFRESH_TOKEN = crypto.randomBytes(32).toString('hex')
process.env.CLIENT_URL = 'http://localhost:5173'
const MONGO = process.env.MONGO_URI_TEST_EVENTS || 'mongodb://127.0.0.1:27017/iit-test-events'

const app = require('../app')
const limits = require('../middleware/rateLimit')
const User = require('../model/User.model')
const Event = require('../model/Events.model')
const Voucher = require('../model/Voucher.model')
const Registration = require('../model/EventRegistration.model')
const { addDays, todayString } = require('../utils/dates')

let server, base
const ctx = {}

const resetLimits = async () => { for (const l of Object.values(limits)) for (const ip of ['127.0.0.1', '::1', '::ffff:127.0.0.1']) await l.resetKey(ip) }
const call = async (method, url, { token, body } = {}) => {
    const init = { method, headers: {} }
    if (token) init.headers.Authorization = `Bearer ${token}`
    if (body !== undefined) { init.headers['Content-Type'] = 'application/json'; init.body = JSON.stringify(body) }
    const res = await fetch(base + url, init)
    return { status: res.status, body: await res.json().catch(() => null) }
}
const login = async (email) => { await resetLimits(); return (await call('POST', '/api/auth/login', { body: { email, password: 'Passw0rd!x' } })).body.accessToken }
const makeUser = async (name, email, role = 'user') => User.create({ name, email, password: await bcrypt.hash('Passw0rd!x', 12), role })
const makeEvent = (over = {}) => Event.create({
    title: `Event ${crypto.randomBytes(3).toString('hex')}`, start: addDays(todayString(), 30), time: '10:00 AM', place: 'Hall',
    seats: 10, filled: 0, fee: 500, ...over,
})
const request = (event, token = ctx.saraToken) => call('POST', '/api/event-registrations', { token, body: { event: String(event._id) } })
const decide = (registration, status, note) => call('PATCH', `/api/event-registrations/${registration._id}/status`, { token: ctx.adminToken, body: { status, reviewNote: note } })

before(async () => {
    await mongoose.connect(MONGO)
    await mongoose.connection.dropDatabase()
    await Promise.all(Object.values(mongoose.models).map((m) => m.init()))
    server = app.listen(0)
    base = `http://127.0.0.1:${server.address().port}`
    ctx.admin = await makeUser('Admin', 'admin@e.test', 'admin')
    ctx.sara = await makeUser('Sara Ahmed', 'sara@e.test')
    ctx.ali = await makeUser('Ali Khan', 'ali@e.test')
    ctx.adminToken = await login('admin@e.test')
    ctx.saraToken = await login('sara@e.test')
    ctx.aliToken = await login('ali@e.test')
})

after(async () => {
    server.close()
    await mongoose.connection.dropDatabase()
    await mongoose.disconnect()
})

describe('Asking to join an event', () => {
    test('a student sends a request and it starts as pending', async () => {
        ctx.paid = await makeEvent({ title: 'Paid Workshop', fee: 500 })
        const res = await request(ctx.paid)
        assert.equal(res.status, 201, JSON.stringify(res.body))
        assert.equal(res.body.data.status, 'pending')
        ctx.reg = await Registration.findOne({ user: ctx.sara._id, event: ctx.paid._id })
        assert.equal((await Event.findById(ctx.paid._id)).filled, 0, 'no seat is taken until an admin accepts')
        assert.equal(await Voucher.countDocuments(), 0, 'and no voucher yet')
    })

    test('the same student cannot ask twice (409)', async () => {
        assert.equal((await request(ctx.paid)).status, 409)
    })

    test('guests and admins cannot send requests', async () => {
        assert.equal((await call('POST', '/api/event-registrations', { body: { event: String(ctx.paid._id) } })).status, 401)
        assert.equal((await request(ctx.paid, ctx.adminToken)).status, 403)
    })

    test('bad input: unknown event, malformed id, operator object, finished event', async () => {
        assert.equal((await call('POST', '/api/event-registrations', { token: ctx.saraToken, body: { event: '64b64b64b64b64b64b64b64b' } })).status, 404)
        assert.equal((await call('POST', '/api/event-registrations', { token: ctx.saraToken, body: { event: 'nope' } })).status, 400)
        assert.equal((await call('POST', '/api/event-registrations', { token: ctx.saraToken, body: { event: { $ne: null } } })).status, 400)
        assert.equal((await call('POST', '/api/event-registrations', { token: ctx.saraToken, body: {} })).status, 400)
        const past = await makeEvent({ start: addDays(todayString(), -10) })
        assert.equal((await request(past)).status, 400)
        const stillRunning = await makeEvent({ start: addDays(todayString(), -2), end: addDays(todayString(), 2) })
        assert.equal((await request(stillRunning)).status, 201, 'an event that is still running can be joined')
    })

    test('an event that is already full cannot be requested', async () => {
        const full = await makeEvent({ seats: 5, filled: 5 })
        const res = await request(full)
        assert.equal(res.status, 409)
        assert.match(res.body.message, /full/)
    })

    test('a student sees only their own requests, with the event details', async () => {
        const mine = await call('GET', '/api/event-registrations/mine', { token: ctx.saraToken })
        assert.equal(mine.status, 200)
        assert.equal(mine.body.count, 2)
        const row = mine.body.data.find((r) => r.event.title === 'Paid Workshop')
        assert.deepEqual([row.status, row.event.fee], ['pending', 500])
        assert.equal((await call('GET', '/api/event-registrations/mine', { token: ctx.aliToken })).body.count, 0)
        assert.equal((await call('GET', '/api/event-registrations/mine')).status, 401)
        assert.equal((await call('GET', '/api/event-registrations/mine', { token: ctx.adminToken })).status, 403)
    })
})

describe('Admin decisions', () => {
    test('only admins can list and decide', async () => {
        assert.equal((await call('GET', '/api/event-registrations', { token: ctx.saraToken })).status, 403)
        assert.equal((await call('GET', '/api/event-registrations')).status, 401)
        const patch = await call('PATCH', `/api/event-registrations/${ctx.reg._id}/status`, { token: ctx.saraToken, body: { status: 'approved' } })
        assert.equal(patch.status, 403)
        assert.equal((await call('DELETE', `/api/event-registrations/${ctx.reg._id}`, { token: ctx.saraToken })).status, 403)
        assert.equal((await Registration.findById(ctx.reg._id)).status, 'pending')
    })

    test('admin lists requests with a status filter and the pending count', async () => {
        const all = await call('GET', '/api/event-registrations', { token: ctx.adminToken })
        assert.equal(all.status, 200)
        assert.equal(all.body.total, 2)
        assert.equal(all.body.pending, 2)
        assert.equal(all.body.data[0].user.name, 'Sara Ahmed')
        assert.ok(all.body.data[0].event.title)
        assert.equal((await call('GET', '/api/event-registrations?status=approved', { token: ctx.adminToken })).body.total, 0)
        assert.equal((await call('GET', '/api/event-registrations?status[$ne]=x', { token: ctx.adminToken })).status, 200)
    })

    test('invalid statuses are refused', async () => {
        assert.equal((await decide(ctx.reg, 'maybe')).status, 400)
        assert.equal((await decide(ctx.reg, undefined)).status, 400)
        assert.equal((await call('PATCH', '/api/event-registrations/64b64b64b64b64b64b64b64b/status', { token: ctx.adminToken, body: { status: 'approved' } })).status, 404)
    })

    test('accepting takes a seat and creates the fee voucher straight away', async () => {
        const res = await decide(ctx.reg, 'approved', 'See you there')
        assert.equal(res.status, 200)
        assert.equal((await Event.findById(ctx.paid._id)).filled, 1)

        const [v] = await Voucher.find({ student: ctx.sara._id })
        assert.equal(v.kind, 'event')
        assert.equal(v.amount, 500)
        assert.equal(v.title, 'Paid Workshop')
        assert.deepEqual([v.monthNumber, v.totalMonths], [1, 1])
        assert.deepEqual([v.issueDate, v.dueDate], [todayString(), addDays(todayString(), 10)])
        assert.deepEqual([v.periodStart, v.periodEnd], [ctx.paid.start, ctx.paid.start])
        assert.equal(v.status, 'unpaid')
        assert.match(v.voucherNumber, /^FV-\d{4}-\d{6}$/)

        const mine = (await call('GET', '/api/vouchers/mine', { token: ctx.saraToken })).body
        assert.equal(mine.summary.unpaidCount, 1, 'the reminder banner shows it')
        const opened = await call('GET', `/api/vouchers/${v._id}`, { token: ctx.saraToken })
        assert.equal(opened.status, 200)
        assert.equal(opened.body.data.kind, 'event')
        ctx.eventVoucher = v
    })

    test('accepting again does not take another seat or make another voucher', async () => {
        await decide(ctx.reg, 'approved')
        await decide(ctx.reg, 'approved')
        assert.equal((await Event.findById(ctx.paid._id)).filled, 1)
        assert.equal(await Voucher.countDocuments({ student: ctx.sara._id }), 1)
    })

    test('the student dashboard counts accepted events', async () => {
        const dash = await call('GET', '/api/student/dashboard', { token: ctx.saraToken })
        assert.equal(dash.body.data.stats.registeredEvents, 1)
    })

    test('a free event takes a seat but creates no voucher', async () => {
        const free = await makeEvent({ title: 'Free Talk', fee: 0 })
        await request(free, ctx.aliToken)
        const reg = await Registration.findOne({ user: ctx.ali._id, event: free._id })
        assert.equal((await decide(reg, 'approved')).status, 200)
        assert.equal((await Event.findById(free._id)).filled, 1)
        assert.equal(await Voucher.countDocuments({ student: ctx.ali._id }), 0)
    })

    test('an event without a seat limit just counts the people', async () => {
        const open = await makeEvent({ title: 'Open Day', seats: undefined, fee: 0 })
        await request(open, ctx.aliToken)
        const reg = await Registration.findOne({ user: ctx.ali._id, event: open._id })
        assert.equal((await decide(reg, 'approved')).status, 200)
        assert.equal((await Event.findById(open._id)).filled, 1)
    })

    test('a full event cannot be accepted, and the request stays pending', async () => {
        const event = await makeEvent({ seats: 1, filled: 0, fee: 0 })
        await request(event, ctx.saraToken)
        await request(event, ctx.aliToken)
        const [first, second] = await Registration.find({ event: event._id }).sort({ createdAt: 1 })
        assert.equal((await decide(first, 'approved')).status, 200)
        const res = await decide(second, 'approved')
        assert.equal(res.status, 409)
        assert.match(res.body.message, /full/)
        assert.equal((await Registration.findById(second._id)).status, 'pending')
        assert.equal((await Event.findById(event._id)).filled, 1)
    })

    test('two admins accepting for the last seat at the same moment: only one gets it', async () => {
        const event = await makeEvent({ seats: 1, filled: 0, fee: 300 })
        await request(event, ctx.saraToken)
        await request(event, ctx.aliToken)
        const regs = await Registration.find({ event: event._id })
        const results = await Promise.all(regs.map((r) => decide(r, 'approved')))
        assert.deepEqual(results.map((r) => r.status).sort(), [200, 409])
        assert.equal((await Event.findById(event._id)).filled, 1)
        assert.equal(await Voucher.countDocuments({ event: event._id }), 1)
    })

    test('rejecting an accepted request frees the seat and cancels the unpaid voucher', async () => {
        const res = await decide(ctx.reg, 'rejected', 'Sorry')
        assert.equal(res.status, 200)
        assert.equal((await Event.findById(ctx.paid._id)).filled, 0)
        assert.equal((await Voucher.findById(ctx.eventVoucher._id)).status, 'cancelled')
        const mine = (await call('GET', '/api/vouchers/mine', { token: ctx.saraToken })).body
        assert.equal(mine.data.some((v) => String(v._id) === String(ctx.eventVoucher._id)), false, 'the student is no longer chased for it')
        const accepted = await Registration.countDocuments({ user: ctx.sara._id, status: 'approved' })
        assert.equal((await call('GET', '/api/student/dashboard', { token: ctx.saraToken })).body.data.stats.registeredEvents, accepted)
        assert.equal((await Registration.findById(ctx.reg._id)).status, 'rejected', 'and this one no longer counts')
    })

    test('accepting again takes the seat back and brings the voucher back', async () => {
        await decide(ctx.reg, 'approved')
        assert.equal((await Event.findById(ctx.paid._id)).filled, 1)
        assert.equal((await Voucher.findById(ctx.eventVoucher._id)).status, 'unpaid')
        assert.equal(await Voucher.countDocuments({ eventRegistration: ctx.reg._id }), 1, 'still only one voucher')
    })

    test('a paid event voucher stays paid when the request is rejected later', async () => {
        await call('PATCH', `/api/vouchers/${ctx.eventVoucher._id}/pay`, { token: ctx.adminToken, body: { paymentMethod: 'cash' } })
        await decide(ctx.reg, 'rejected')
        assert.equal((await Voucher.findById(ctx.eventVoucher._id)).status, 'paid')
        await decide(ctx.reg, 'approved')
    })

    test('deleting a request frees the seat and cancels its unpaid voucher', async () => {
        const event = await makeEvent({ fee: 700 })
        await request(event, ctx.aliToken)
        const reg = await Registration.findOne({ event: event._id })
        await decide(reg, 'approved')
        assert.equal((await Event.findById(event._id)).filled, 1)
        assert.equal((await call('DELETE', `/api/event-registrations/${reg._id}`, { token: ctx.adminToken })).status, 200)
        assert.equal((await Event.findById(event._id)).filled, 0)
        assert.equal((await Voucher.findOne({ event: event._id })).status, 'cancelled')
        assert.equal(await Registration.countDocuments({ _id: reg._id }), 0)
    })

    test('the seat count never goes below zero', async () => {
        const event = await makeEvent({ fee: 0 })
        await request(event, ctx.aliToken)
        const reg = await Registration.findOne({ event: event._id })
        await decide(reg, 'rejected')
        await decide(reg, 'pending')
        assert.equal((await Event.findById(event._id)).filled, 0)
    })

    test('the admin dashboard shows the pending requests', async () => {
        const stats = await call('GET', '/api/admin/stats', { token: ctx.adminToken })
        assert.equal(stats.body.data.eventRequests.pending, await Registration.countDocuments({ status: 'pending' }))
    })
})

describe('Event fee field', () => {
    const body = (over = {}) => ({ title: 'Fee Field Test', start: addDays(todayString(), 20), time: '9 AM', place: 'Hall', ...over })

    test('an event can have a fee, and it defaults to free', async () => {
        const free = await call('POST', '/api/events', { token: ctx.adminToken, body: body() })
        assert.equal(free.status, 201)
        assert.equal(free.body.data.fee, 0)
        const paid = await call('POST', '/api/events', { token: ctx.adminToken, body: body({ fee: '1500' }) })
        assert.equal(paid.body.data.fee, 1500)
        const upd = await call('PUT', `/api/events/${paid.body.data._id}`, { token: ctx.adminToken, body: { fee: '' } })
        assert.equal(upd.body.data.fee, 0, 'an empty fee means free')
    })

    test('a wrong fee is refused', async () => {
        for (const fee of ['-5', '1.5', 'abc', '99999999999']) {
            const res = await call('POST', '/api/events', { token: ctx.adminToken, body: body({ fee }) })
            assert.equal(res.status, 400, `fee ${fee}`)
            assert.ok(res.body.errors.fee)
        }
    })
})
