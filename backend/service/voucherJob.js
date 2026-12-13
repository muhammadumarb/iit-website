const { generateDueVouchers } = require('./voucher.service')

const HOUR = 60 * 60 * 1000

// One run of the job. A failure is logged, never thrown, so it can not crash the server.
const runVoucherJob = async () => {
    try {
        const result = await generateDueVouchers()
        if (result.created > 0) console.log(`Fee vouchers: ${result.created} created`)
        return result
    } catch (error) {
        console.error('Fee voucher job failed:', error.message)
        return null
    }
}

// Runs once at startup (to catch up after the server was off) and then every hour.
// Running it often is harmless: it only creates vouchers that are missing, never duplicates.
// If several servers run at once, the database refuses duplicate months.
const startVoucherJob = () => {
    if (process.env.DISABLE_VOUCHER_JOB === 'true') return null
    runVoucherJob()
    const timer = setInterval(runVoucherJob, HOUR)
    timer.unref() // do not keep the process alive just for this timer
    return timer
}

module.exports = { runVoucherJob, startVoucherJob }
