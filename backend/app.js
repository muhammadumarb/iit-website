const express = require('express')
const cors = require('cors')
const helmet = require('helmet')
const cookieParser = require('cookie-parser')
const path = require('path')

const { clientOrigins } = require('./confiq/env')
const limits = require('./middleware/rateLimit')
const sanitize = require('./middleware/sanitize')
const { notFound, errorHandler } = require('./middleware/errorHandler')

const app = express()

// Behind a reverse proxy (Nginx, Render ...) set TRUST_PROXY=1 so rate limits see the real IP.
if (process.env.TRUST_PROXY) app.set('trust proxy', Number(process.env.TRUST_PROXY))

// Images are loaded by the frontend from another origin, so they must be allowed cross-origin.
app.use(helmet({ crossOriginResourcePolicy: { policy: 'cross-origin' } }))

app.use(cors({
    origin: (origin, cb) => {
        // no Origin header = curl, server to server, same origin
        if (!origin || clientOrigins().includes(origin)) return cb(null, true)
        cb(null, false)
    },
    credentials: true,
}))

app.use(express.json({ limit: '50kb' }))
app.use(cookieParser())
app.use(sanitize)
app.use('/api', limits.api)

// Only public images (courses, events, stories). Admission photos are private and never served from here.
app.use('/uploads', express.static(path.join(__dirname, 'uploads/public'), { index: false, dotfiles: 'ignore' }))

app.get('/api/health', (req, res) => res.json({ success: true, status: 'ok' }))
app.get('/', (req, res) =>{ res.send({activeStatus:true,error:false,message:'API is running'})})
app.use('/api/auth', require('./Router/User.router'))
app.use('/api/course', require('./Router/Courses.router'))
app.use('/api/events', require('./Router/Events.router'))
app.use('/api/event-registrations', require('./Router/EventRegistration.router'))
app.use('/api/addmission', require('./Router/Addmission.router'))
app.use('/api/contact', require('./Router/Contact.routet'))
app.use('/api/donations', require('./Router/Donation.router'))
app.use('/api/stories', require('./Router/Stories.router'))
app.use('/api/certificates', require('./Router/Verifycertificate.router'))
app.use('/api/vouchers', require('./Router/Voucher.router'))
app.use('/api/student', require('./Router/Student.router'))
app.use('/api/admin', require('./Router/Admin.router'))
app.use('/api/public', require('./Router/Public.router'))

app.use(notFound)
app.use(errorHandler)

module.exports = app
