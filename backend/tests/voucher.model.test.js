// The Voucher model against a real MongoDB (its own database, so it never touches the API tests' data).
const { test, describe, before, after } = require('node:test')
const assert = require('node:assert/strict')
const crypto = require('crypto')
const mongoose = require('mongoose')
const Voucher = require('../model/Voucher.model')

const id = () => new mongoose.Types.ObjectId()
const base = (over = {}) => ({
    voucherNumber: 'FV-2027-000001', student: id(), enrollment: id(), course: id(),
    studentName: 'Sara Ahmed', title: 'Web Development', monthNumber: 1, totalMonths: 6,
    periodStart: '2026-12-01', periodEnd: '2026-12-31', amount: 10000, issueDate: '2027-01-01', dueDate: '2027-01-11', ...over,
})
const invalid = async (doc) => (await new Voucher(doc).validate().then(() => null, (e) => e))?.errors || null

before(async () => {
    await mongoose.connect(process.env.MONGO_URI_TEST_VOUCHER || 'mongodb://127.0.0.1:27017/iit-test-voucher')
    await mongoose.connection.dropDatabase()
    await Voucher.init() // builds the unique indexes
})
after(async () => {
    await mongoose.connection.dropDatabase()
    await mongoose.disconnect()
})

describe('Voucher model', () => {
    test('a normal voucher saves and starts as unpaid', async () => {
        const v = await Voucher.create(base())
        assert.equal(v.status, 'unpaid')
        assert.equal(v.paidAt, null)
        assert.equal(v.paymentMethod, null)
        assert.ok(v.createdAt)
    })

    test('required fields are enforced', async () => {
        const errors = await invalid(base({ student: undefined, course: undefined, enrollment: undefined, amount: undefined, voucherNumber: undefined }))
        for (const f of ['student', 'course', 'enrollment', 'amount', 'voucherNumber']) assert.ok(errors[f], f)
    })

    test('numbers, dates, status and payment method are validated', async () => {
        assert.ok((await invalid(base({ amount: 0 }))).amount)
        assert.ok((await invalid(base({ monthNumber: 0 }))).monthNumber)
        assert.ok((await invalid(base({ monthNumber: 61 }))).monthNumber)
        assert.ok((await invalid(base({ dueDate: '11-01-2027' }))).dueDate)
        assert.ok((await invalid(base({ periodStart: 'soon' }))).periodStart)
        assert.ok((await invalid(base({ status: 'maybe' }))).status)
        assert.ok((await invalid(base({ paymentMethod: 'bitcoin' }))).paymentMethod)
        assert.equal(await invalid(base({ status: 'paid', paymentMethod: 'bank', receiptReference: 'SLIP-1' })), null)
        assert.equal(await invalid(base({ status: 'cancelled' })), null)
    })

    test('the same month of the same enrollment cannot get two vouchers (even at the same moment)', async () => {
        const enrollment = id()
        await Voucher.create(base({ voucherNumber: 'FV-2027-000010', enrollment, monthNumber: 2 }))
        await assert.rejects(Voucher.create(base({ voucherNumber: 'FV-2027-000011', enrollment, monthNumber: 2 })), (e) => e.code === 11000)

        // two creators racing for the same month: exactly one wins
        const enrollment2 = id()
        const results = await Promise.allSettled([1, 2, 3, 4, 5].map((n) =>
            Voucher.create(base({ voucherNumber: `FV-2027-0001${n}0`, enrollment: enrollment2, monthNumber: 1 }))))
        assert.equal(results.filter((r) => r.status === 'fulfilled').length, 1)
        assert.equal(await Voucher.countDocuments({ enrollment: enrollment2 }), 1)
    })

    test('another month of the same enrollment is allowed', async () => {
        const enrollment = id()
        await Voucher.create(base({ voucherNumber: 'FV-2027-000020', enrollment, monthNumber: 1 }))
        await Voucher.create(base({ voucherNumber: 'FV-2027-000021', enrollment, monthNumber: 2 }))
        assert.equal(await Voucher.countDocuments({ enrollment }), 2)
    })

    test('voucher numbers are unique', async () => {
        await Voucher.create(base({ voucherNumber: 'FV-2027-000030' }))
        await assert.rejects(Voucher.create(base({ voucherNumber: 'FV-2027-000030' })), (e) => e.code === 11000)
    })

    test('isOverdue is worked out from the due date and status, and is part of the JSON', async () => {
        const overdue = new Voucher(base({ dueDate: '2020-01-01' }))
        const paid = new Voucher(base({ dueDate: '2020-01-01', status: 'paid' }))
        const cancelled = new Voucher(base({ dueDate: '2020-01-01', status: 'cancelled' }))
        const future = new Voucher(base({ dueDate: '2999-01-01' }))
        assert.equal(overdue.isOverdue, true)
        assert.equal(paid.isOverdue, false)
        assert.equal(cancelled.isOverdue, false)
        assert.equal(future.isOverdue, false)
        assert.equal(JSON.parse(JSON.stringify(overdue)).isOverdue, true)
    })

    test('a voucher keeps its own copy of the name, title and amount', async () => {
        const v = await Voucher.create(base({ voucherNumber: 'FV-2027-000040', studentName: 'Old Name', title: 'Old Title', amount: 5000 }))
        const found = await Voucher.findById(v._id)
        assert.deepEqual([found.studentName, found.title, found.amount], ['Old Name', 'Old Title', 5000])
    })

    test('stored with the expected indexes', async () => {
        const keys = (await Voucher.collection.indexes()).map((i) => Object.keys(i.key).join('+'))
        for (const k of ['voucherNumber', 'student', 'status', 'enrollment+monthNumber', 'eventRegistration']) assert.ok(keys.includes(k), k)
    })

    describe('event vouchers', () => {
        const eventVoucher = (over = {}) => ({
            voucherNumber: `FV-2027-${crypto.randomInt(100000, 999999)}`, kind: 'event', student: id(), eventRegistration: id(), event: id(),
            studentName: 'Sara Ahmed', title: 'AI Workshop', monthNumber: 1, totalMonths: 1,
            periodStart: '2027-02-10', periodEnd: '2027-02-10', amount: 500, issueDate: '2026-12-05', dueDate: '2026-12-15', ...over,
        })

        test('an event voucher needs no enrollment or course', async () => {
            assert.equal(await invalid(eventVoucher()), null)
        })

        test('an event voucher must say which registration and event it belongs to', async () => {
            const errors = await invalid(eventVoucher({ eventRegistration: undefined, event: undefined }))
            assert.ok(errors.eventRegistration && errors.event)
        })

        test('a course voucher still needs its enrollment and course', async () => {
            const errors = await invalid(base({ enrollment: undefined, course: undefined }))
            assert.ok(errors.enrollment && errors.course)
        })

        test('many event vouchers can exist (they have no enrollment), but one per registration', async () => {
            await Voucher.create(eventVoucher())
            await Voucher.create(eventVoucher())
            const registration = id()
            await Voucher.create(eventVoucher({ eventRegistration: registration }))
            await assert.rejects(Voucher.create(eventVoucher({ eventRegistration: registration })), (e) => e.code === 11000)
        })
    })
})
