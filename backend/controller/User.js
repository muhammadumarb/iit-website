const bcrypt = require('bcrypt')
const jwt = require('jsonwebtoken')
const userModel = require('../model/User.model')
const USERDTO = require('../DTO/RegisterDto')
const AppError = require('../utils/AppError')
const { text, isEmail, isStrongPassword, failIfAny } = require('../utils/validate')
const { isProd } = require('../confiq/env')

const ACCESS_TTL = '15m'
const REFRESH_TTL_MS = 7 * 24 * 60 * 60 * 1000

// Used to burn the same time as a real check when the email does not exist.
const DUMMY_HASH = bcrypt.hashSync('not-a-real-password', 12)

const signAccessToken = (user) =>
    jwt.sign({ id: user._id, role: user.role }, process.env.Access_TOKEN, { expiresIn: ACCESS_TTL })

const signRefreshToken = (user) =>
    jwt.sign({ id: user._id }, process.env.REFRESH_TOKEN, { expiresIn: Math.floor(REFRESH_TTL_MS / 1000) })

// The refresh token only travels in an httpOnly cookie, scoped to the auth routes.
const cookieOptions = () => ({
    httpOnly: true,
    secure: isProd(),
    sameSite: process.env.COOKIE_SAMESITE || 'strict',
    path: '/api/auth',
})

const startSession = (res, user) => {
    res.cookie('refreshToken', signRefreshToken(user), { ...cookieOptions(), maxAge: REFRESH_TTL_MS })
    return signAccessToken(user)
}

exports.createAccount = async (req, res) => {
    // The role from the request body is ignored on purpose. Admins are created with `npm run create-admin`.
    const name = text(req.body.name, 60)
    const email = text(req.body.email, 254).toLowerCase()
    const password = req.body.password

    const errors = {}
    if (name.length < 2) errors.name = 'Please enter your name'
    if (!isEmail(email)) errors.email = 'Please enter a valid email'
    if (!isStrongPassword(password)) errors.password = 'Password must be 8-72 characters and include a letter and a number'
    failIfAny(errors)

    if (await userModel.exists({ email })) {
        throw new AppError(409, 'An account with this email already exists', { email: 'Already registered' })
    }

    const user = await userModel.create({
        name,
        email,
        password: await bcrypt.hash(password, 12),
        role: 'user',
    })

    const accessToken = startSession(res, user)
    res.status(201).json({ success: true, message: 'Account created', user: new USERDTO(user), accessToken })
}

exports.loginAccount = async (req, res) => {
    const email = text(req.body.email, 254).toLowerCase()
    const password = typeof req.body.password === 'string' ? req.body.password : ''

    const user = email ? await userModel.findOne({ email }).select('+password') : null
    const passwordOk = await bcrypt.compare(password, user ? user.password : DUMMY_HASH)

    // Same message for "no such user" and "wrong password" so emails cannot be probed.
    if (!user || !passwordOk || !user.isActive) {
        throw new AppError(401, 'Invalid email or password')
    }

    const accessToken = startSession(res, user)
    res.status(200).json({ success: true, message: 'Login successful', user: new USERDTO(user), accessToken })
}

exports.RefreshToken = async (req, res) => {
    const token = req.cookies?.refreshToken
    if (!token) throw new AppError(401, 'Not logged in')

    let payload
    try {
        payload = jwt.verify(token, process.env.REFRESH_TOKEN)
    } catch {
        res.clearCookie('refreshToken', cookieOptions())
        throw new AppError(401, 'Session expired, please log in again')
    }

    const user = await userModel.findById(payload.id)
    if (!user || !user.isActive) {
        res.clearCookie('refreshToken', cookieOptions())
        throw new AppError(401, 'Account not found or disabled')
    }

    const accessToken = startSession(res, user) // also rotates the refresh cookie
    res.status(200).json({ success: true, user: new USERDTO(user), accessToken })
}

exports.LogOut = async (req, res) => {
    res.clearCookie('refreshToken', cookieOptions())
    res.status(200).json({ success: true, message: 'Logged out' })
}

exports.getMe = async (req, res) => {
    res.status(200).json({ success: true, user: new USERDTO(req.user) })
}
