require('dotenv').config()
const { checkEnv } = require('./confiq/env')
const connectDB = require('./confiq/Db')
const { startVoucherJob } = require('./service/voucherJob')

checkEnv()
const app = require('./app')

const PORT = process.env.PORT || 2000

connectDB().then(() => {
    app.listen(PORT, () => console.log(`Server running on port ${PORT}`))
    startVoucherJob()
})
