// Creates a demo student who joined a course about five weeks ago, so you can see
// fee vouchers, the reminder banner and the printable voucher today.
//
//   npm run demo-fees              create the demo data
//   npm run demo-fees -- --remove  delete it again
//
// It refuses to run when NODE_ENV=production, so it can never touch your real students.
require('dotenv').config()
const bcrypt = require('bcrypt')
const mongoose = require('mongoose')
const User = require('../model/User.model')
const Course = require('../model/Courses.model')
const Enrollment = require('../model/Enrollment.model')
const Voucher = require('../model/Voucher.model')
const { generateDueVouchers } = require('../service/voucher.service')
const { addDays, todayString } = require('../utils/dates')

const DEMO = {
    email: 'demo.student@iit.test',
    password: 'Demo1234pass',
    name: 'Demo Student',
    courseTitle: 'Demo: Fee Voucher Course',
}

const remove = async () => {
    const user = await User.findOne({ email: DEMO.email })
    const course = await Course.findOne({ title: DEMO.courseTitle })

    // Only ever delete things that belong to the demo. If nothing of the demo exists there is
    // nothing to filter by, and we must not run a delete with an empty filter (that would match everything).
    if (user) {
        await Voucher.deleteMany({ student: user._id })
        await Enrollment.deleteMany({ user: user._id })
    }
    if (course) {
        await Voucher.deleteMany({ course: course._id })
        await Enrollment.deleteMany({ course: course._id })
        await course.deleteOne()
    }
    if (user) await user.deleteOne()
    console.log(user || course ? 'Demo data removed.' : 'No demo data found.')
}

const create = async () => {
    await remove() // start clean, so running it twice never doubles anything

    const today = todayString()
    // 35 days ago: the first voucher was issued then (so it is overdue now),
    // and the second one was issued about a week ago and is still due soon.
    const startDate = addDays(today, -35)

    const user = await User.create({
        name: DEMO.name,
        email: DEMO.email,
        password: await bcrypt.hash(DEMO.password, 12),
        role: 'user',
    })
    const course = await Course.create({
        title: DEMO.courseTitle,
        description: 'A demo course created by npm run demo-fees. Delete it with: npm run demo-fees -- --remove',
        level: 'Beginner',
        duration: '3 months',
        icon: 'FaBookOpen',
        totalFee: 9000,
        durationMonths: 3,
        startDate,
        lessons: [{ title: 'Lesson one' }, { title: 'Lesson two' }, { title: 'Lesson three' }],
    })
    const enrollment = await Enrollment.create({ user: user._id, course: course._id })
    // the student joined on the first day of the course
    // (createdAt is protected against changes in Mongoose, so this goes straight to the collection)
    await Enrollment.collection.updateOne({ _id: enrollment._id }, { $set: { createdAt: new Date(`${startDate}T07:00:00Z`) } })

    const result = await generateDueVouchers()

    console.log('\nDemo data created.')
    console.log(`  Course : ${DEMO.courseTitle}  (Rs. 9,000 over 3 months, joined ${startDate})`)
    console.log(`  Vouchers created now: ${result.created}  (one overdue, one due soon)`)
    console.log('\n  Log in as the student:')
    console.log(`    email    : ${DEMO.email}`)
    console.log(`    password : ${DEMO.password}`)
    console.log('\n  Remove it later with: npm run demo-fees -- --remove\n')
}

const run = async () => {
    if (process.env.NODE_ENV === 'production') {
        throw new Error('Refusing to run: NODE_ENV is production. Demo data must never be created on a live site.')
    }
    await mongoose.connect(process.env.MONGO_URI)
    if (process.argv.includes('--remove')) await remove()
    else await create()
}

run()
    .catch((error) => { console.error(error.message); process.exitCode = 1 })
    .finally(() => mongoose.disconnect())
