require('dotenv').config()
const { checkEnv } = require('./confiq/env')
const connectDB = require('./confiq/Db')
const { startVoucherJob } = require('./service/voucherJob')

checkEnv()
const app = require('./app')

const PORT = process.env.PORT || 2000

if (process.env.VERCEL) {
    // Vercel par: har request se pehle DB connect ho (cached)
    let dbReady
    app.use(async (req, res, next) => {
        try {
            dbReady = dbReady || connectDB()
            await dbReady
            next()
        } catch (err) {
            dbReady = null
            next(err)
        }
    })
} else {
    // Local par: normal server + cron job
    connectDB().then(() => {
        app.listen(PORT, () => console.log(`Server running on port ${PORT}`))
        startVoucherJob()
    })
}

module.exports = app