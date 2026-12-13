// Fail at startup (not at the first request) if something important is missing.
const required = ['MONGO_URI', 'Access_TOKEN', 'REFRESH_TOKEN']

const checkEnv = () => {
    const missing = required.filter((name) => !process.env[name])
    if (missing.length) {
        throw new Error(`Missing environment variables: ${missing.join(', ')}`)
    }
    if (process.env.Access_TOKEN.length < 32 || process.env.REFRESH_TOKEN.length < 32) {
        throw new Error('Access_TOKEN and REFRESH_TOKEN must be at least 32 characters')
    }
    if (process.env.Access_TOKEN === process.env.REFRESH_TOKEN) {
        throw new Error('Access_TOKEN and REFRESH_TOKEN must be different')
    }
}

const isProd = () => process.env.NODE_ENV === 'production'

const clientOrigins = () =>
    (process.env.CLIENT_URL || 'http://localhost:5173').split(',').map((s) => s.trim()).filter(Boolean)

const branches = () =>
    (process.env.BRANCHES || 'Hyderabad Campus').split(',').map((s) => s.trim()).filter(Boolean)

module.exports = { checkEnv, isProd, clientOrigins, branches }
