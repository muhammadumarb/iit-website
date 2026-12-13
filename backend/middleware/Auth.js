const jwt = require('jsonwebtoken')
const userModel = require('../model/User.model')
const AppError = require('../utils/AppError')

// Reads the short-lived access token from "Authorization: Bearer ...".
// The role is loaded from the database on every request, so demoting or
// deactivating a user takes effect immediately, not when the token expires.
const loadUser = async (req) => {
    const header = req.headers.authorization || ''
    if (!header.startsWith('Bearer ')) return null

    let payload
    try {
        payload = jwt.verify(header.slice(7), process.env.Access_TOKEN)
    } catch {
        throw new AppError(401, 'Invalid or expired token')
    }

    const user = await userModel.findById(payload.id)
    if (!user || !user.isActive) throw new AppError(401, 'Account not found or disabled')
    return user
}

exports.Auth = async (req, res, next) => {
    const user = await loadUser(req)
    if (!user) throw new AppError(401, 'Authentication required')
    req.user = user
    next()
}

// For routes that work for guests but should know the user if there is one.
exports.OptionalAuth = async (req, res, next) => {
    req.user = await loadUser(req)
    next()
}

exports.RoleAuth = (...roles) => (req, res, next) => {
    if (!req.user || !roles.includes(req.user.role)) {
        throw new AppError(403, 'You do not have permission to do this')
    }
    next()
}

exports.AdminOnly = exports.RoleAuth('admin')
