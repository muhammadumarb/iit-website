// Fee vouchers: the generator, the API, the permissions, the admission hooks and the demo script.
// Uses its own database ("iit-test-vouchers"), so it never mixes with the other test files.
const { test, describe, before, after } = require('node:test')
const assert = require('node:assert/strict')
const { execFile } = require('node:child_process')
const path = require('path')
const crypto = require('crypto')
const bcrypt = require('bcrypt')
const mongoose = require('mongoose')

process.env.NODE_ENV = 'test'
process.env.Access_TOKEN = crypto.randomBytes(32).toString('hex')
process.env.REFRESH_TOKEN = crypto.randomBytes(32).toString('hex')
process.env.CLIENT_URL = 'http://localhost:5173'
process.env.BRANCHES = 'Main Campus'
process.env.PAYMENT_BANK_NAME = 'Test Bank'
process.env.PAYMENT_ACCOUNT_NUMBER = '0123-456789'
process.env.PAYMENT_EASYPAISA_NUMBER = '0300 1112223'
delete process.env.PAYMENT_IBAN
const MONGO = process.env.MONGO_URI_TEST_VOUCHERS || 'mongodb://127.0.0.1:27017/iit-test-vouchers'

const app = require('../app')
const limits = require('../middleware/rateLimit')
const User = require('../model/User.model')
const Course = require('../model/Courses.model')
const Enrollment = require('../model/Enrollment.model')
const Admission = require('../model/Addmission.model')
const Voucher = require('../model/Voucher.model')
const Counter = require('../model/Counter.model')
const service = require('../service/voucher.service')
const { runVoucherJob, startVoucherJob } = require('../service/voucherJob')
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
const login = async (email, password) => { await resetLimits(); return (await call('POST', '/api/auth/login', { body: { email, password } })).body.accessToken }
const makeUser = async (name, email, role = 'user') =>
    User.create({ name, email, password: await bcrypt.hash('Passw0rd!x', 12), role })
const makeCourse = (over = {}) => Course.create({
    title: `Course ${crypto.randomBytes(3).toString('hex')}`, description: 'd', level: 'Beginner', duration: '3 months',
    totalFee: 9000, durationMonths: 3, startDate: '2026-10-01', lessons: [{ title: 'L1' }], ...over,
})
// an enrollment that "joined" on a given date (the join date decides when the months start for late joiners)
const enroll = async (user, course, joinedOn = '2026-10-01') => {
    const e = await Enrollment.create({ user: user._id, course: course._id })
    // createdAt is immutable in Mongoose, so set it straight in the collection
    await Enrollment.collection.updateOne({ _id: e._id }, { $set: { createdAt: new Date(`${joinedOn}T07:00:00Z`) } })
    return e
}
const forStudent = (user) => Voucher.find({ student: user._id }).sort({ monthNumber: 1 })

before(async () => {
    await mongoose.connect(MONGO)
    await mongoose.connection.dropDatabase()
    await Promise.all(Object.values(mongoose.models).map((m) => m.init()))
    server = app.listen(0)
    base = `http://127.0.0.1:${server.address().port}`
    ctx.admin = await makeUser('Admin', 'admin@v.test', 'admin')
    ctx.sara = await makeUser('Sara Ahmed', 'sara@v.test')
    ctx.ali = await makeUser('Ali Khan', 'ali@v.test')
    ctx.adminToken = await login('admin@v.test', 'Passw0rd!x')
    ctx.saraToken = await login('sara@v.test', 'Passw0rd!x')
    ctx.aliToken = await login('ali@v.test', 'Passw0rd!x')
})

after(async () => {
    server.close()
    await mongoose.connection.dropDatabase()
    await mongoose.disconnect()
})

// =====================================================================
describe('Voucher generator', () => {
    test('nothing is created before the student was accepted', async () => {
        ctx.course = await makeCourse()                          // Rs. 9,000 over 3 months, starts 1 Oct 2026
        ctx.enrollment = await enroll(ctx.sara, ctx.course)      // accepted on 1 Oct 2026
        const r = await service.generateDueVouchers({ today: '2026-09-30' })
        assert.equal(r.created, 0)
        assert.equal((await forStudent(ctx.sara)).length, 0)
    })

    test('the first voucher is created on the day of acceptance, with the right details', async () => {
        const r = await service.generateDueVouchers({ today: '2026-10-01' })
        assert.equal(r.created, 1)
        const [v] = await forStudent(ctx.sara)
        assert.equal(v.voucherNumber, 'FV-2026-000001')
        assert.equal(v.kind, 'course')
        assert.equal(v.amount, 3000)
        assert.deepEqual([v.monthNumber, v.totalMonths], [1, 3])
        assert.deepEqual([v.periodStart, v.periodEnd, v.issueDate, v.dueDate], ['2026-10-01', '2026-10-31', '2026-10-01', '2026-10-11'])
        assert.equal(v.studentName, 'Sara Ahmed')
        assert.equal(v.title, ctx.course.title)
        assert.equal(v.status, 'unpaid')
        assert.equal(String(v.enrollment), String(ctx.enrollment._id))
    })

    test('running it again, or many times, creates nothing new', async () => {
        for (let i = 0; i < 3; i++) assert.equal((await service.generateDueVouchers({ today: '2026-10-01' })).created, 0)
        assert.equal((await forStudent(ctx.sara)).length, 1)
    })

    test('the next voucher appears on the day the next month begins', async () => {
        assert.equal((await service.generateDueVouchers({ today: '2026-10-31' })).created, 0)
        assert.equal((await service.generateDueVouchers({ today: '2026-11-01' })).created, 1)
        const list = await forStudent(ctx.sara)
        assert.deepEqual(list.map((v) => v.voucherNumber), ['FV-2026-000001', 'FV-2026-000002'])
        assert.deepEqual([list[1].periodStart, list[1].issueDate], ['2026-11-01', '2026-11-01'])
    })

    test('after the course ends there are exactly 3 vouchers, never more', async () => {
        await service.generateDueVouchers({ today: '2026-12-01' })
        await service.generateDueVouchers({ today: '2030-06-01' })
        const list = await forStudent(ctx.sara)
        assert.equal(list.length, 3)
        assert.equal(list.reduce((sum, v) => sum + v.amount, 0), 9000, 'the vouchers add up to the course fee')
    })

    test('a server that was off for months catches up in one run', async () => {
        const course = await makeCourse({ startDate: '2026-01-01' })
        await enroll(ctx.ali, course, '2026-01-01')
        const r = await service.generateDueVouchers({ today: '2026-03-15' })
        assert.equal(r.created, 3)
        assert.deepEqual((await forStudent(ctx.ali)).map((v) => v.monthNumber), [1, 2, 3])
    })

    test('two runs at the same moment never create a duplicate or fail', async () => {
        const racer = await makeUser('Racer', 'racer@v.test')
        const course = await makeCourse({ startDate: '2025-01-01', durationMonths: 4, totalFee: 8000 })
        await enroll(racer, course, '2025-01-01')
        const before = await Voucher.countDocuments()
        const runs = await Promise.all([1, 2, 3, 4, 5].map(() => service.generateDueVouchers({ today: '2026-06-01' })))
        assert.equal(await Voucher.countDocuments() - before, runs.reduce((n, r) => n + r.created, 0), 'every created voucher is counted once')
        const list = await forStudent(racer)
        assert.equal(list.length, 4)
        assert.equal(new Set(list.map((v) => v.voucherNumber)).size, 4, 'numbers are unique')
        assert.equal(new Set(list.map((v) => v.monthNumber)).size, 4)
    })

    test('voucher numbers are unique and have no gaps within each year', async () => {
        const byYear = {}
        for (const v of await Voucher.find()) (byYear[v.voucherNumber.slice(3, 7)] ??= []).push(Number(v.voucherNumber.slice(-6)))
        assert.ok(Object.keys(byYear).length >= 2, 'vouchers from more than one year are covered')
        for (const [year, numbers] of Object.entries(byYear)) {
            numbers.sort((a, b) => a - b)
            assert.deepEqual(numbers, numbers.map((_, i) => i + 1), `year ${year}`)
        }
    })

    test('someone accepted after the course started is counted from the day they were accepted', async () => {
        const late = await makeUser('Late Joiner', 'late@v.test')
        const course = await makeCourse({ startDate: '2026-10-01' })
        await enroll(late, course, '2026-10-20')
        await service.generateDueVouchers({ today: '2026-10-19' })
        assert.equal((await forStudent(late)).length, 0)
        await service.generateDueVouchers({ today: '2026-10-20' })
        const [v] = await forStudent(late)
        assert.deepEqual([v.periodStart, v.periodEnd, v.issueDate], ['2026-10-20', '2026-11-19', '2026-10-20'])
        await service.generateDueVouchers({ today: '2030-01-01' })
        assert.equal((await forStudent(late)).length, 3, 'still the full number of months')
    })

    test('someone accepted before the course starts is billed at once, for the month the course starts', async () => {
        const early = await makeUser('Early Bird', 'early@v.test')
        const course = await makeCourse({ startDate: '2027-02-01' })
        await enroll(early, course, '2026-11-01')
        await service.generateDueVouchers({ today: '2026-11-01' })
        const [v] = await forStudent(early)
        assert.deepEqual([v.periodStart, v.periodEnd, v.issueDate, v.dueDate], ['2027-02-01', '2027-02-28', '2026-11-01', '2026-11-11'])
        await service.generateDueVouchers({ today: '2027-02-28' })
        assert.equal((await forStudent(early)).length, 1, 'month 2 is billed when it begins')
        await service.generateDueVouchers({ today: '2027-03-01' })
        assert.equal((await forStudent(early)).length, 2)
    })

    test('a course without a start date is counted from the day the student is accepted', async () => {
        const u = await makeUser('No Start', 'nostart@v.test')
        const course = await makeCourse({ startDate: '' })
        await enroll(u, course, '2026-11-10')
        await service.generateDueVouchers({ today: '2026-11-10' })
        const [v] = await forStudent(u)
        assert.deepEqual([v.periodStart, v.periodEnd], ['2026-11-10', '2026-12-09'])
    })

    test('free courses, cancelled enrollments and deleted courses create nothing', async () => {
        const u = await makeUser('Edge Case', 'edge@v.test')
        const free = await makeCourse({ totalFee: 0, durationMonths: 0 })
        const cancelled = await makeCourse()
        const gone = await makeCourse()
        await enroll(u, free)
        const ce = await enroll(u, cancelled); await Enrollment.updateOne({ _id: ce._id }, { status: 'cancelled' })
        await enroll(u, gone); await Course.deleteOne({ _id: gone._id })
        await service.generateDueVouchers({ today: '2035-01-01' })
        assert.equal((await forStudent(u)).length, 0)
    })

    test('changing the course fee later does not change vouchers that already exist', async () => {
        const u = await makeUser('Fee Change', 'feechange@v.test')
        const course = await makeCourse({ totalFee: 9000 })
        await enroll(u, course)
        await service.generateDueVouchers({ today: '2026-10-01' })
        const first = (await forStudent(u))[0]
        await Course.updateOne({ _id: course._id }, { totalFee: 30000, title: 'Renamed Course' })
        await service.generateDueVouchers({ today: '2026-11-01' })
        const list = await forStudent(u)
        assert.equal(list[0].amount, 3000, 'the issued voucher keeps its amount')
        assert.equal(list[0].title, first.title, 'and its title')
        assert.equal(list[1].amount, 10000, 'only vouchers created after the change use the new fee')
    })

    test('generateForEnrollment creates the first voucher for one enrollment', async () => {
        const u = await makeUser('Single', 'single@v.test')
        const course = await makeCourse({ startDate: '' })
        const e = await Enrollment.findById((await enroll(u, course, '2026-10-20'))._id) // as saved in the database
        assert.equal((await service.generateForEnrollment(e, { today: '2026-10-20' })).created, 1)
        assert.equal((await service.generateForEnrollment(e, { today: '2026-10-20' })).created, 0)
        assert.equal((await forStudent(u)).length, 1)
    })

    test('the counter gives 1, 2, 3 and never the same number twice, even when asked together', async () => {
        const numbers = await Promise.all(Array.from({ length: 20 }, () => service.nextVoucherNumber(2099)))
        assert.equal(new Set(numbers).size, 20)
        assert.deepEqual([...numbers].sort(), Array.from({ length: 20 }, (_, i) => `FV-2099-${String(i + 1).padStart(6, '0')}`))
        assert.equal((await Counter.findById('voucher-2099')).seq, 20)
    })
})

// =====================================================================
describe('Voucher API: reading', () => {
    test('a student sees only their own vouchers, with a summary', async () => {
        const res = await call('GET', '/api/vouchers/mine', { token: ctx.saraToken })
        assert.equal(res.status, 200)
        assert.equal(res.body.data.length, 3)
        assert.equal(res.body.summary.unpaidCount, 3)
        assert.equal(res.body.summary.unpaidAmount, 9000)
        const today = todayString()
        const expectedOverdue = res.body.data.filter((v) => v.dueDate < today).length
        assert.equal(res.body.summary.overdueCount, expectedOverdue)
        assert.ok(expectedOverdue >= 1, 'month 1 (due 11 Oct 2026) is overdue by now')
        assert.ok(res.body.data.every((v) => v.isOverdue === (v.dueDate < today)), 'isOverdue follows the due date')
        assert.ok(res.body.data.every((v) => String(v.student) === String(ctx.sara._id)))
        const ali = await call('GET', '/api/vouchers/mine', { token: ctx.aliToken })
        assert.equal(ali.body.data.length, await Voucher.countDocuments({ student: ctx.ali._id }))
        assert.ok(ali.body.data.every((v) => String(v.student) === String(ctx.ali._id)), 'never someone else\'s voucher')
    })

    test('a student can open their own voucher and gets the payment details; others get 404', async () => {
        const [v] = (await call('GET', '/api/vouchers/mine', { token: ctx.saraToken })).body.data
        ctx.voucherId = v._id
        const own = await call('GET', `/api/vouchers/${v._id}`, { token: ctx.saraToken })
        assert.equal(own.status, 200)
        assert.deepEqual(own.body.payment.lines.map((l) => l.label), ['Bank', 'Account number', 'Easypaisa number'], 'only the lines that are filled in')
        assert.equal((await call('GET', `/api/vouchers/${v._id}`, { token: ctx.aliToken })).status, 404)
        assert.equal((await call('GET', `/api/vouchers/${v._id}`, { token: ctx.adminToken })).status, 200)
        assert.equal((await call('GET', `/api/vouchers/${v._id}`)).status, 401)
        assert.equal((await call('GET', '/api/vouchers/not-an-id', { token: ctx.saraToken })).status, 400)
        assert.equal((await call('GET', '/api/vouchers/64b64b64b64b64b64b64b64b', { token: ctx.saraToken })).status, 404)
    })

    test('guests and admins cannot use the student endpoint', async () => {
        assert.equal((await call('GET', '/api/vouchers/mine')).status, 401)
        assert.equal((await call('GET', '/api/vouchers/mine', { token: ctx.adminToken })).status, 403)
    })

    test('a student cannot use any admin voucher endpoint', async () => {
        for (const [m, u, b] of [
            ['GET', '/api/vouchers'], ['POST', '/api/vouchers/generate'],
            ['PATCH', `/api/vouchers/${ctx.voucherId}/pay`, { paymentMethod: 'cash' }], ['PATCH', `/api/vouchers/${ctx.voucherId}/unpay`],
        ]) assert.equal((await call(m, u, { token: ctx.saraToken, body: b })).status, 403, `${m} ${u}`)
        for (const [m, u] of [['GET', '/api/vouchers'], ['POST', '/api/vouchers/generate']]) assert.equal((await call(m, u)).status, 401)
        assert.equal((await Voucher.findById(ctx.voucherId)).status, 'unpaid', 'nothing changed')
    })

    test('admin lists vouchers with filters, search, paging and totals', async () => {
        const all = await call('GET', '/api/vouchers', { token: ctx.adminToken })
        assert.equal(all.status, 200)
        assert.ok(all.body.total >= 5)
        assert.ok(all.body.totals.unpaidAmount > 0)
        const overdue = await call('GET', '/api/vouchers?status=overdue', { token: ctx.adminToken })
        const expectedOverdue = await Voucher.countDocuments({ status: 'unpaid', dueDate: mongoose.trusted({ $lt: todayString() }) })
        assert.ok(expectedOverdue > 0 && expectedOverdue < all.body.total, 'some, but not all, are overdue')
        assert.equal(overdue.body.total, expectedOverdue)
        assert.ok(overdue.body.data.every((v) => v.status === 'unpaid' && v.isOverdue))
        assert.equal(all.body.totals.overdueCount, expectedOverdue)
        assert.equal((await call('GET', '/api/vouchers?status=paid', { token: ctx.adminToken })).body.total, 0)
        assert.equal((await call('GET', '/api/vouchers?search=sara', { token: ctx.adminToken })).body.total, 3)
        assert.equal((await call('GET', '/api/vouchers?search=' + encodeURIComponent(ctx.course.title), { token: ctx.adminToken })).body.total, 3, 'search by title')
        assert.equal((await call('GET', '/api/vouchers?search=FV-2026-000001', { token: ctx.adminToken })).body.total, 1)
        assert.equal((await call('GET', '/api/vouchers?limit=2&page=2', { token: ctx.adminToken })).body.data.length, 2)
        assert.equal((await call('GET', '/api/vouchers?search=(a%2B)%2B%24', { token: ctx.adminToken })).status, 200, 'regex-like input is harmless')
        assert.equal((await call('GET', '/api/vouchers?status[$ne]=paid', { token: ctx.adminToken })).status, 200)
    })

    test('a voucher whose due date is in the future is not overdue', async () => {
        const u = await makeUser('Future', 'future@v.test')
        const joined = addDays(todayString(), -33)
        const course = await makeCourse({ startDate: joined, totalFee: 3000, durationMonths: 3 })
        await enroll(u, course, joined)
        await service.generateDueVouchers()
        const token = await login('future@v.test', 'Passw0rd!x')
        const mine = (await call('GET', '/api/vouchers/mine', { token })).body
        assert.equal(mine.data.length, 2, 'month 1 (33 days ago) and month 2 (about a week ago)')
        assert.deepEqual(mine.data.map((v) => v.isOverdue), [false, true], 'newest first: month 2 is not due yet, month 1 is overdue')
        assert.equal(mine.summary.overdueCount, 1)
        assert.equal(mine.summary.unpaidCount, 2)
    })
})

// =====================================================================
describe('Voucher API: marking paid', () => {
    test('payment details are validated', async () => {
        const pay = (body) => call('PATCH', `/api/vouchers/${ctx.voucherId}/pay`, { token: ctx.adminToken, body })
        assert.equal((await pay({})).status, 400)
        assert.equal((await pay({ paymentMethod: 'bitcoin' })).status, 400)
        const noRef = await pay({ paymentMethod: 'bank' })
        assert.equal(noRef.status, 400)
        assert.ok(noRef.body.errors.receiptReference)
        assert.equal((await pay({ paymentMethod: { $ne: '' } })).status, 400)
        assert.equal((await Voucher.findById(ctx.voucherId)).status, 'unpaid')
        const notSubmitted = await pay({ paymentMethod: 'bank', receiptReference: 'SLIP-4471' })
        assert.equal(notSubmitted.status, 409, 'bank payment cannot be verified before the student records screenshot submission')
    })

    test('student can record that the WhatsApp receipt screenshot was sent', async () => {
        const wrongOwner = await call('PATCH', `/api/vouchers/${ctx.voucherId}/receipt-submitted`, {
            token: ctx.aliToken, body: { receiptReference: 'TXN-WRONG-OWNER' },
        })
        assert.equal(wrongOwner.status, 404)

        const submitted = await call('PATCH', `/api/vouchers/${ctx.voucherId}/receipt-submitted`, {
            token: ctx.saraToken, body: { receiptReference: 'TXN-4471' },
        })
        assert.equal(submitted.status, 200)
        assert.equal(submitted.body.data.paymentSubmissionStatus, 'submitted')
        assert.equal(submitted.body.data.receiptReference, 'TXN-4471')

        const returned = await call('PATCH', `/api/vouchers/${ctx.voucherId}/request-resubmission`, {
            token: ctx.adminToken, body: { note: 'Please send a clearer screenshot.' },
        })
        assert.equal(returned.status, 200)
        assert.equal(returned.body.data.paymentSubmissionStatus, 'needs_resubmission')

        const resubmitted = await call('PATCH', `/api/vouchers/${ctx.voucherId}/receipt-submitted`, {
            token: ctx.saraToken, body: { receiptReference: 'TXN-4471' },
        })
        assert.equal(resubmitted.status, 200)
        assert.equal(resubmitted.body.data.paymentSubmissionStatus, 'submitted')
    })

    test('admin marks a voucher paid with a bank slip number', async () => {
        const res = await call('PATCH', `/api/vouchers/${ctx.voucherId}/pay`, {
            token: ctx.adminToken, body: { paymentMethod: 'bank', receiptReference: 'SLIP-4471', note: 'Paid at branch' },
        })
        assert.equal(res.status, 200, JSON.stringify(res.body))
        assert.equal(res.body.data.status, 'paid')
        assert.equal(res.body.data.receiptReference, 'SLIP-4471')
        assert.equal(String(res.body.data.markedPaidBy), String(ctx.admin._id))
        assert.ok(res.body.data.paidAt)
        assert.equal(res.body.data.isOverdue, false, 'a paid voucher is never overdue')
    })

    test('cash needs no reference', async () => {
        const [, second] = (await call('GET', '/api/vouchers/mine', { token: ctx.saraToken })).body.data
        const res = await call('PATCH', `/api/vouchers/${second._id}/pay`, { token: ctx.adminToken, body: { paymentMethod: 'cash' } })
        assert.equal(res.status, 200)
        ctx.cashVoucherId = second._id
    })

    test('the student sees the change and the summary shrinks', async () => {
        const mine = (await call('GET', '/api/vouchers/mine', { token: ctx.saraToken })).body
        assert.equal(mine.summary.unpaidCount, 1)
        assert.equal(mine.summary.unpaidAmount, 3000)
        assert.equal(mine.data.filter((v) => v.status === 'paid').length, 2)
    })

    test('a paid voucher cannot be paid again (409)', async () => {
        const res = await call('PATCH', `/api/vouchers/${ctx.voucherId}/pay`, { token: ctx.adminToken, body: { paymentMethod: 'cash' } })
        assert.equal(res.status, 409)
    })

    test('two admins clicking at the same moment: exactly one wins', async () => {
        const v = (await Voucher.findOne({ status: 'unpaid' }))
        const results = await Promise.all([1, 2, 3, 4].map(() =>
            call('PATCH', `/api/vouchers/${v._id}/pay`, { token: ctx.adminToken, body: { paymentMethod: 'cash' } })))
        assert.deepEqual(results.map((r) => r.status).sort(), [200, 409, 409, 409])
        await call('PATCH', `/api/vouchers/${v._id}/unpay`, { token: ctx.adminToken })
    })

    test('a mistake can be undone, and only a paid voucher can be undone', async () => {
        const undo = await call('PATCH', `/api/vouchers/${ctx.cashVoucherId}/unpay`, { token: ctx.adminToken })
        assert.equal(undo.status, 200)
        assert.equal(undo.body.data.status, 'unpaid')
        assert.equal(undo.body.data.paidAt, null)
        assert.equal(undo.body.data.paymentMethod, null)
        assert.equal((await call('PATCH', `/api/vouchers/${ctx.cashVoucherId}/unpay`, { token: ctx.adminToken })).status, 409)
        assert.equal((await call('PATCH', '/api/vouchers/64b64b64b64b64b64b64b64b/pay', { token: ctx.adminToken, body: { paymentMethod: 'cash' } })).status, 404)
    })

    test('admin "Generate now" runs the same safe job', async () => {
        const res = await call('POST', '/api/vouchers/generate', { token: ctx.adminToken })
        assert.equal(res.status, 200)
        assert.equal(typeof res.body.data.created, 'number')
        const again = await call('POST', '/api/vouchers/generate', { token: ctx.adminToken })
        assert.equal(again.body.data.created, 0)
        assert.match(again.body.message, /up to date/)
    })
})

// =====================================================================
describe('Admission decisions and vouchers', () => {
    const admissionFor = (user, course) => Admission.create({
        user: user._id, fullName: user.name, fatherName: 'Father', email: user.email, phone: '03001234567',
        course: course._id, classMode: 'Online', branch: 'Main Campus',
    })
    const decide = (admission, admissionStatus) =>
        call('PATCH', `/api/addmission/${admission._id}/status`, { token: ctx.adminToken, body: { admissionStatus } })

    test('accepting an admission creates the first fee voucher right away', async () => {
        const u = await makeUser('Accepted Student', 'accepted@v.test')
        const course = await makeCourse({ startDate: '', totalFee: 10000, durationMonths: 3 })
        const admission = await admissionFor(u, course)
        assert.equal((await forStudent(u)).length, 0, 'nothing while the request is only pending')

        assert.equal((await decide(admission, 'approved')).status, 200)
        const list = await forStudent(u)
        assert.equal(list.length, 1)
        assert.equal(list[0].amount, 3334)
        assert.equal(list[0].issueDate, todayString())
        assert.equal(list[0].dueDate, addDays(todayString(), 10))
        assert.equal(list[0].status, 'unpaid')

        const token = await login('accepted@v.test', 'Passw0rd!x')
        const mine = (await call('GET', '/api/vouchers/mine', { token })).body
        assert.equal(mine.summary.unpaidCount, 1, 'the reminder banner has something to show')
        assert.equal(mine.summary.overdueCount, 0)
    })

    test('accepting a second time does not create another voucher', async () => {
        const u = await User.findOne({ email: 'accepted@v.test' })
        const admission = await Admission.findOne({ user: u._id })
        await decide(admission, 'approved')
        assert.equal((await forStudent(u)).length, 1)
    })

    test('a free course creates no voucher when accepted', async () => {
        const u = await makeUser('Free Student', 'freestudent@v.test')
        const course = await makeCourse({ totalFee: 0, durationMonths: 0 })
        await decide(await admissionFor(u, course), 'approved')
        assert.equal((await forStudent(u)).length, 0)
        assert.equal(await Enrollment.countDocuments({ user: u._id, status: 'active' }), 1, 'but the student is enrolled')
    })

    test('rejecting cancels the unpaid vouchers and keeps the paid ones', async () => {
        const u = await makeUser('Rejected Student', 'rej@v.test')
        const course = await makeCourse({ startDate: '' })
        const admission = await admissionFor(u, course)
        await decide(admission, 'approved')
        await service.generateDueVouchers({ today: '2035-01-01' })          // months 2 and 3
        const [m1, m2, m3] = await forStudent(u)
        await call('PATCH', `/api/vouchers/${m1._id}/pay`, { token: ctx.adminToken, body: { paymentMethod: 'cash' } })

        assert.equal((await decide(admission, 'rejected')).status, 200)
        const after = await forStudent(u)
        assert.deepEqual(after.map((v) => v.status), ['paid', 'cancelled', 'cancelled'])

        const token = await login('rej@v.test', 'Passw0rd!x')
        const mine = (await call('GET', '/api/vouchers/mine', { token })).body
        assert.equal(mine.data.length, 1, 'cancelled vouchers are hidden from the student')
        assert.equal(mine.summary.unpaidCount, 0)
        ctx.rejected = { user: u, admission, ids: [m1._id, m2._id, m3._id] }
    })

    test('no new vouchers are created for a rejected student', async () => {
        const before = await Voucher.countDocuments({ student: ctx.rejected.user._id })
        await service.generateDueVouchers({ today: '2040-01-01' })
        assert.equal(await Voucher.countDocuments({ student: ctx.rejected.user._id }), before)
    })

    test('accepting again brings the cancelled vouchers back, without making new ones', async () => {
        const { user, admission } = ctx.rejected
        await decide(admission, 'approved')
        assert.deepEqual((await forStudent(user)).map((v) => v.status), ['paid', 'unpaid', 'unpaid'])
        await service.generateDueVouchers({ today: '2040-01-01' })
        assert.equal((await forStudent(user)).length, 3)
    })

    test('deleting an admission cancels its unpaid vouchers', async () => {
        const { user, admission } = ctx.rejected
        await call('DELETE', `/api/addmission/${admission._id}`, { token: ctx.adminToken })
        assert.ok((await forStudent(user)).every((v) => v.status !== 'unpaid'))
    })
})

// =====================================================================
describe('Dashboard totals', () => {
    test('the admin dashboard shows voucher numbers that match the database', async () => {
        const res = await call('GET', '/api/admin/stats', { token: ctx.adminToken })
        const v = res.body.data.vouchers
        const unpaid = await Voucher.find({ status: 'unpaid' })
        const paid = await Voucher.find({ status: 'paid' })
        assert.equal(v.unpaidCount, unpaid.length)
        assert.equal(v.unpaidAmount, unpaid.reduce((s, x) => s + x.amount, 0))
        assert.equal(v.overdueCount, unpaid.filter((x) => x.isOverdue).length)
        assert.equal(v.paidCount, paid.length)
        assert.equal(v.paidAmount, paid.reduce((s, x) => s + x.amount, 0))
    })
})

// =====================================================================
describe('The daily job', () => {
    test('a failure inside the job is logged, not thrown', async () => {
        const original = service.generateDueVouchers
        const orig = console.error
        let logged = ''
        console.error = (...a) => { logged = a.join(' ') }
        // run the job against a closed connection by breaking Enrollment.find for one call
        const find = Enrollment.find
        Enrollment.find = () => { throw new Error('database is down') }
        try {
            const result = await runVoucherJob()
            assert.equal(result, null)
            assert.match(logged, /database is down/)
        } finally {
            Enrollment.find = find
            console.error = orig
            assert.equal(service.generateDueVouchers, original)
        }
    })

    test('startVoucherJob schedules an hourly timer that does not keep the process alive, and can be switched off', async () => {
        process.env.DISABLE_VOUCHER_JOB = 'true'
        assert.equal(startVoucherJob(), null)
        process.env.DISABLE_VOUCHER_JOB = 'false'
        const timer = startVoucherJob()
        assert.ok(timer)
        assert.equal(timer.hasRef(), false)
        clearInterval(timer)
    })
})

// =====================================================================
describe('Demo script', () => {
    const run = (args = [], env = {}) => new Promise((resolve) => {
        execFile('node', [path.join(__dirname, '../scripts/demoFees.js'), ...args], {
            env: { ...process.env, MONGO_URI: MONGO, ...env }, cwd: path.join(__dirname, '..'),
        }, (error, stdout, stderr) => resolve({ code: error ? error.code : 0, stdout, stderr }))
    })

    test('it refuses to run in production', async () => {
        const res = await run([], { NODE_ENV: 'production' })
        assert.notEqual(res.code, 0)
        assert.match(res.stderr, /production/)
        assert.equal(await User.countDocuments({ email: 'demo.student@iit.test' }), 0)
    })

    test('--remove when there is no demo data deletes nothing (it must not match everything)', async () => {
        const vouchersBefore = await Voucher.countDocuments()
        const usersBefore = await User.countDocuments()
        const coursesBefore = await Course.countDocuments()
        const res = await run(['--remove'])
        assert.equal(res.code, 0)
        assert.match(res.stdout, /No demo data/)
        assert.equal(await Voucher.countDocuments(), vouchersBefore)
        assert.equal(await User.countDocuments(), usersBefore)
        assert.equal(await Course.countDocuments(), coursesBefore)
    })

    test('it creates a student with one overdue voucher and one due soon, and --remove cleans up only the demo', async () => {
        const vouchersBefore = await Voucher.countDocuments()
        const res = await run()
        assert.equal(res.code, 0, res.stderr)
        assert.match(res.stdout, /demo\.student@iit\.test/)

        const demo = await User.findOne({ email: 'demo.student@iit.test' })
        const list = await forStudent(demo)
        assert.equal(list.length, 2)
        assert.equal(list[0].isOverdue, true, 'month 1 is overdue')
        assert.equal(list[1].isOverdue, false, 'month 2 is due soon')
        assert.equal(list.reduce((s, v) => s + v.amount, 0), 6000)

        const token = await login('demo.student@iit.test', 'Demo1234pass')
        assert.equal((await call('GET', '/api/vouchers/mine', { token })).body.summary.unpaidCount, 2)

        const again = await run()                                       // running twice never doubles anything
        assert.equal(again.code, 0)
        assert.equal(await Voucher.countDocuments({ student: (await User.findOne({ email: 'demo.student@iit.test' }))._id }), 2)

        const gone = await run(['--remove'])
        assert.equal(gone.code, 0)
        assert.equal(await User.countDocuments({ email: 'demo.student@iit.test' }), 0)
        assert.equal(await Course.countDocuments({ title: 'Demo: Fee Voucher Course' }), 0)
        assert.equal(await Voucher.countDocuments(), vouchersBefore, 'the other vouchers are untouched')
    })
})
