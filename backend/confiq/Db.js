const mongoose = require('mongoose')

// Any filter value that looks like a query operator ($ne, $gt ...) is rejected by Mongoose.
mongoose.set('sanitizeFilter', true)

const connectDB = async () => {
    try {
        await mongoose.connect(process.env.MONGO_URI)
        await require('./migrate')()
        console.log('Db is connected')
    } catch (error) {
        console.error('Database connection failed:', error.message)
        process.exit(1)
    }
}

module.exports = connectDB
