const Admission = require('../model/Addmission.model')
const Voucher = require('../model/Voucher.model')
const Certificate = require('../model/Verifycertificate.model')

// Runs once at startup. It brings an existing database up to date with the models:
//  - drops indexes that no longer exist in the models (the old unique CNIC index would
//    otherwise reject the second application for a course now that CNIC is gone),
//  - creates the new ones,
//  - renames courseTitle to title on vouchers made by an older version.
const prepareDatabase = async () => {
    await Admission.syncIndexes()
    await Voucher.syncIndexes()
    // Removes a leftover unique index (e.g. on the old field "number") that made every new certificate a duplicate.
    await Certificate.syncIndexes()

    await Voucher.collection.updateMany(
        { title: { $exists: false }, courseTitle: { $exists: true } },
        [{ $set: { title: '$courseTitle', kind: 'course' } }]
    )
}

module.exports = prepareDatabase
