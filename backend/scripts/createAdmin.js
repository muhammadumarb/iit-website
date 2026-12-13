// Creates the first admin (or promotes an existing user).
// Usage: set ADMIN_NAME, ADMIN_EMAIL, ADMIN_PASSWORD in .env, then run: npm run create-admin
require('dotenv').config()
const bcrypt = require('bcrypt')
const mongoose = require('mongoose')
const userModel = require('../model/User.model')
const { isEmail, isStrongPassword } = require('../utils/validate')

const run = async () => {
    const { ADMIN_NAME, ADMIN_EMAIL, ADMIN_PASSWORD, MONGO_URI } = process.env
    if (!ADMIN_NAME || !isEmail(ADMIN_EMAIL || '') || !isStrongPassword(ADMIN_PASSWORD)) {
        throw new Error('Set ADMIN_NAME, a valid ADMIN_EMAIL and a strong ADMIN_PASSWORD (8+ chars, letter + number) in .env')
    }

    await mongoose.connect(MONGO_URI)
    const email = ADMIN_EMAIL.toLowerCase()
    const existing = await userModel.findOne({ email })

    if (existing) {
        existing.role = 'admin'
        existing.isActive = true
        existing.password = await bcrypt.hash(ADMIN_PASSWORD, 12)
        await existing.save()
        console.log(`Existing user ${email} is now an admin (password updated).`)
    } else {
        await userModel.create({
            name: ADMIN_NAME,
            email,
            password: await bcrypt.hash(ADMIN_PASSWORD, 12),
            role: 'admin',
        })
        console.log(`Admin ${email} created.`)
    }
    console.log('Now remove ADMIN_PASSWORD from your .env file.')
}

run()
    .catch((error) => { console.error(error.message); process.exitCode = 1 })
    .finally(() => mongoose.disconnect())
