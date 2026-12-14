require('dotenv').config()
const { checkEnv } = require('../confiq/env')
const connectDB = require('../confiq/Db')

checkEnv()
const app = require('../app')

let dbReady
module.exports = async (req, res) => {
    try {
        dbReady = dbReady || connectDB()
        await dbReady
    } catch (err) {
        dbReady = null
        console.error('DB connection failed:', err)
        return res.status(500).json({ success: false, message: 'Database connection failed' })
    }
    return app(req, res)
}