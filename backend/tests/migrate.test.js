// What happens to a database made by the previous version of the project.
const { test, describe, before, after } = require('node:test')
const assert = require('node:assert/strict')
const mongoose = require('mongoose')

const Admission = require('../model/Addmission.model')
const Voucher = require('../model/Voucher.model')
const prepareDatabase = require('../confiq/migrate')

const MONGO = process.env.MONGO_URI_TEST_MIGRATE || 'mongodb://127.0.0.1:27017/iit-test-migrate'
const id = () => new mongoose.Types.ObjectId()

before(async () => {
    await mongoose.connect(MONGO)
    // let Mongoose finish creating its own indexes first, otherwise it would do it again in the middle of this setup
    await Promise.all([Admission.init(), Voucher.init()])
    await mongoose.connection.dropDatabase()
    // build the collections the way the old version left them: only the old indexes
    await Admission.createCollection()
    await Voucher.createCollection()
    await Admission.collection.createIndex({ cnic: 1, course: 1 }, { unique: true })
    await Voucher.collection.createIndex({ enrollment: 1, monthNumber: 1 }, { unique: true })
})

after(async () => {
    await mongoose.connection.dropDatabase()
    await mongoose.disconnect()
})

const oldAdmission = (course, over = {}) => ({
    user: id(), fullName: 'Old Applicant', fatherName: 'Father', email: 'a@b.co', phone: '03001234567',
    cnic: '41301-1234567-1', dateOfBirth: new Date('2002-01-01'), qualification: 'Matric', address: 'Old street',
    course, classMode: 'Online', branch: 'Main', admissionStatus: 'approved', ...over,
})

describe('database from the previous version', () => {
    const course = id()

    test('before the update, the old CNIC index would reject the second application for a course', async () => {
        await Admission.collection.insertOne(oldAdmission(course))
        const newStyle = oldAdmission(course, { cnic: undefined, dateOfBirth: undefined, qualification: undefined, address: undefined })
        delete newStyle.cnic; delete newStyle.dateOfBirth; delete newStyle.qualification; delete newStyle.address
        await Admission.collection.insertOne({ ...newStyle, user: id() })
        await assert.rejects(Admission.collection.insertOne({ ...newStyle, user: id() }), (e) => e.code === 11000, 'two applications without a CNIC clash on (null, course)')
    })

    test('the old vouchers keep their data after the update', async () => {
        await Voucher.collection.insertOne({
            voucherNumber: 'FV-2026-000001', student: id(), enrollment: id(), course: id(),
            studentName: 'Sara', courseTitle: 'Web Development', monthNumber: 1, totalMonths: 3,
            periodStart: '2026-10-01', periodEnd: '2026-10-31', amount: 3000, issueDate: '2026-11-01', dueDate: '2026-11-11', status: 'unpaid',
        })
        await Voucher.collection.insertOne({
            voucherNumber: 'FV-2026-000002', student: id(), enrollment: id(), course: id(),
            studentName: 'Ali', courseTitle: 'Python', monthNumber: 1, totalMonths: 3,
            periodStart: '2026-10-01', periodEnd: '2026-10-31', amount: 3000, issueDate: '2026-11-01', dueDate: '2026-11-11', status: 'paid',
        })
    })

    test('the update fixes the indexes, and renames courseTitle to title', async () => {
        await prepareDatabase()

        const admissionIndexes = (await Admission.collection.indexes()).map((i) => Object.keys(i.key).join('+'))
        assert.ok(!admissionIndexes.includes('cnic+course'), 'the CNIC index is gone')
        assert.ok(admissionIndexes.includes('user+course'))

        const vouchers = await Voucher.find().sort({ voucherNumber: 1 })
        assert.deepEqual(vouchers.map((v) => v.title), ['Web Development', 'Python'])
        assert.deepEqual(vouchers.map((v) => v.kind), ['course', 'course'])
        assert.deepEqual(vouchers.map((v) => v.status), ['unpaid', 'paid'], 'status and amounts are untouched')
        assert.deepEqual(vouchers.map((v) => v.amount), [3000, 3000])
    })

    test('after the update: many applications without a CNIC are fine, one per person per course', async () => {
        const fresh = id()
        const apply = (user) => Admission.create({ user, fullName: 'New Applicant', fatherName: 'F', email: 'n@b.co', phone: '03001234567', course: fresh, classMode: 'Online', branch: 'Main' })
        const first = id()
        await apply(first)
        await apply(id())
        await apply(id())
        await assert.rejects(apply(first), (e) => e.code === 11000, 'the same person cannot apply twice')
    })

    test('after the update: event vouchers (which have no enrollment) do not clash with each other', async () => {
        const event = (n) => Voucher.create({
            voucherNumber: `FV-2027-00010${n}`, kind: 'event', student: id(), eventRegistration: id(), event: id(),
            studentName: 'S', title: 'Workshop', monthNumber: 1, totalMonths: 1,
            periodStart: '2027-02-10', periodEnd: '2027-02-10', amount: 500, issueDate: '2026-12-05', dueDate: '2026-12-15',
        })
        await event(1); await event(2); await event(3)
        assert.equal(await Voucher.countDocuments({ kind: 'event' }), 3)
    })

    test('the old applications are still readable (their extra fields are just not shown)', async () => {
        const old = await Admission.findOne({ fullName: 'Old Applicant' })
        assert.equal(old.fullName, 'Old Applicant')
        assert.equal(old.toJSON().cnic, undefined)
        assert.equal(old.toJSON().address, undefined)
    })

    test('running the update again changes nothing and does not fail', async () => {
        const before = await Voucher.countDocuments()
        await prepareDatabase()
        await prepareDatabase()
        assert.equal(await Voucher.countDocuments(), before)
        assert.deepEqual((await Voucher.find({ voucherNumber: 'FV-2026-000001' }))[0].title, 'Web Development')
    })
})
