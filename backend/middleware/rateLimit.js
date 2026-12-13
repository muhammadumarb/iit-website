const rateLimit = require('express-rate-limit')

const limiter = (windowMinutes, max, message) =>
    rateLimit({
        windowMs: windowMinutes * 60 * 1000,
        limit: max,
        standardHeaders: true,
        legacyHeaders: false,
        message: { success: false, message },
    })

module.exports = {
    api: limiter(15, 600, 'Too many requests, please slow down'),
    auth: limiter(15, 10, 'Too many attempts. Try again in 15 minutes'),
    refresh: limiter(15, 60, 'Too many requests, please slow down'),
    contact: limiter(60, 5, 'Too many messages sent. Please try again later'),
    admission: limiter(60, 10, 'Too many applications submitted. Please try again later'),
    eventRegistration: limiter(60, 30, 'Too many requests. Please try again later'),
    donation: limiter(15, 10, 'Too many donation attempts. Please try again later'),
    certificate: limiter(15, 30, 'Too many lookups. Please try again later'),
}
