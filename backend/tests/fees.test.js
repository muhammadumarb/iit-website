// Unit tests for the fee maths and date helpers. No database needed.
const { test, describe } = require('node:test')
const assert = require('node:assert/strict')
const { addMonths, addDays, todayString } = require('../utils/dates')
const { splitFee, buildSchedule, vouchersDue, DUE_DAYS } = require('../service/fee.service')

describe('splitFee', () => {
    test('Rs. 10,000 over 3 months is 3,334 + 3,333 + 3,333', () => {
        assert.deepEqual(splitFee(10000, 3), [3334, 3333, 3333])
    })

    test('an even split gives equal months', () => {
        assert.deepEqual(splitFee(60000, 6), [10000, 10000, 10000, 10000, 10000, 10000])
        assert.deepEqual(splitFee(24000, 1), [24000])
    })

    test('the extra rupees go to the first months', () => {
        assert.deepEqual(splitFee(10, 4), [3, 3, 2, 2])
        assert.deepEqual(splitFee(7, 7), [1, 1, 1, 1, 1, 1, 1])
    })

    test('for every total and month count: months add up to the total, differ by at most Rs. 1, never go up', () => {
        for (let months = 1; months <= 12; months++) {
            for (let total = months; total <= 600; total++) {
                const parts = splitFee(total, months)
                assert.equal(parts.length, months)
                assert.equal(parts.reduce((a, b) => a + b, 0), total, `${total} / ${months}`)
                assert.ok(Math.max(...parts) - Math.min(...parts) <= 1, `${total} / ${months}`)
                assert.ok(parts.every((p, i) => Number.isInteger(p) && p >= 1 && (i === 0 || p <= parts[i - 1])), `${total} / ${months}`)
            }
        }
    })

    test('large real-world numbers add up', () => {
        for (const [total, months] of [[99999, 7], [1234567, 11], [10000000, 60], [100, 3]]) {
            assert.equal(splitFee(total, months).reduce((a, b) => a + b, 0), total)
        }
    })

    test('refuses fees that cannot be split into whole rupees of at least Rs. 1', () => {
        for (const [total, months] of [[0, 3], [-10, 3], [10, 0], [10, -1], [5.5, 2], [10, 2.5], [2, 3], [100, 61], ['100', 2], [NaN, 2]]) {
            assert.throws(() => splitFee(total, months), /whole rupees/, `${total} / ${months}`)
        }
    })
})

describe('date helpers', () => {
    test('addMonths: normal months and year change', () => {
        assert.equal(addMonths('2026-12-01', 1), '2027-01-01')
        assert.equal(addMonths('2026-12-15', 6), '2027-06-15')
        assert.equal(addMonths('2026-01-10', 0), '2026-01-10')
        assert.equal(addMonths('2026-01-10', 24), '2028-01-10')
    })

    test('addMonths: a day that does not exist moves to the last day of that month', () => {
        assert.equal(addMonths('2026-01-31', 1), '2026-02-28')
        assert.equal(addMonths('2028-01-31', 1), '2028-02-29', 'leap year')
        assert.equal(addMonths('2026-11-30', 3), '2027-02-28')
        assert.equal(addMonths('2026-03-31', 1), '2026-04-30')
    })

    test('addMonths counts from the original day, so it does not drift', () => {
        assert.equal(addMonths('2026-01-31', 2), '2026-03-31')
        assert.equal(addMonths('2026-01-31', 3), '2026-04-30')
    })

    test('addDays: across month, year and leap day, forwards and backwards', () => {
        assert.equal(addDays('2026-12-25', 10), '2027-01-04')
        assert.equal(addDays('2028-02-28', 1), '2028-02-29')
        assert.equal(addDays('2027-02-28', 1), '2027-03-01')
        assert.equal(addDays('2026-03-01', -1), '2026-02-28')
        assert.equal(addDays('2027-01-01', -1), '2026-12-31')
    })

    test("todayString uses Pakistan's date, not UTC", () => {
        // 20:00 UTC on 31 Dec is already 01:00 on 1 Jan in Karachi (UTC+5)
        assert.equal(todayString(new Date('2026-12-31T20:00:00Z'), 'Asia/Karachi'), '2027-01-01')
        assert.equal(todayString(new Date('2026-12-31T18:59:00Z'), 'Asia/Karachi'), '2026-12-31')
        assert.equal(todayString(new Date('2026-12-31T20:00:00Z'), 'UTC'), '2026-12-31')
        assert.match(todayString(), /^\d{4}-\d{2}-\d{2}$/)
    })
})

describe('buildSchedule', () => {
    const web = { totalFee: 60000, durationMonths: 6, courseStartDate: '2026-12-01', joinedOn: '2026-11-20' }

    test('month 1 is billed the day the student is accepted, later months on the day they begin', () => {
        const plan = buildSchedule(web)
        assert.equal(plan.length, 6)
        assert.deepEqual(plan[0], {
            monthNumber: 1, totalMonths: 6, amount: 10000,
            periodStart: '2026-12-01', periodEnd: '2026-12-31', issueDate: '2026-11-20', dueDate: '2026-11-30',
        })
        assert.deepEqual(plan[1], {
            monthNumber: 2, totalMonths: 6, amount: 10000,
            periodStart: '2027-01-01', periodEnd: '2027-01-31', issueDate: '2027-01-01', dueDate: '2027-01-11',
        })
        assert.deepEqual([plan[5].periodStart, plan[5].periodEnd, plan[5].issueDate], ['2027-05-01', '2027-05-31', '2027-05-01'])
        assert.equal(DUE_DAYS, 10)
    })

    test('amounts add up to the course fee', () => {
        const plan = buildSchedule({ totalFee: 10000, durationMonths: 3, courseStartDate: '2026-12-01', joinedOn: '2026-12-01' })
        assert.deepEqual(plan.map((e) => e.amount), [3334, 3333, 3333])
        assert.equal(plan.reduce((sum, e) => sum + e.amount, 0), 10000)
    })

    test('a student who joins after the course started is counted from the day they joined', () => {
        const plan = buildSchedule({ totalFee: 6000, durationMonths: 3, courseStartDate: '2026-12-01', joinedOn: '2026-12-20' })
        assert.equal(plan.length, 3, 'still pays the full number of months')
        assert.deepEqual([plan[0].periodStart, plan[0].issueDate], ['2026-12-20', '2026-12-20'])
        assert.deepEqual([plan[1].periodStart, plan[1].issueDate], ['2027-01-20', '2027-01-20'])
    })

    test('a course without a start date is counted from the day the student is accepted', () => {
        for (const courseStartDate of ['', undefined, 'soon', '2026-02-30']) {
            const plan = buildSchedule({ totalFee: 9000, durationMonths: 3, courseStartDate, joinedOn: '2026-12-05' })
            assert.equal(plan.length, 3)
            assert.deepEqual([plan[0].periodStart, plan[0].issueDate], ['2026-12-05', '2026-12-05'])
            assert.equal(plan[2].periodStart, '2027-02-05')
        }
    })

    test('months follow each other with no gap and no overlap, even when starting on the 31st', () => {
        for (const joinedOn of ['2026-12-01', '2026-01-31', '2028-01-31', '2026-03-30', '2026-12-31']) {
            const plan = buildSchedule({ totalFee: 12000, durationMonths: 12, joinedOn })
            assert.equal(plan[0].periodStart, joinedOn)
            for (let i = 1; i < plan.length; i++) {
                assert.equal(plan[i].periodStart, addDays(plan[i - 1].periodEnd, 1), `${joinedOn} month ${i + 1}`)
                assert.ok(plan[i].periodEnd >= plan[i].periodStart)
            }
        }
    })

    test('a course starting on 31 January', () => {
        const plan = buildSchedule({ totalFee: 9000, durationMonths: 3, joinedOn: '2026-01-31' })
        assert.deepEqual(plan.map((e) => [e.periodStart, e.periodEnd]), [
            ['2026-01-31', '2026-02-27'], ['2026-02-28', '2026-03-30'], ['2026-03-31', '2026-04-29'],
        ])
    })

    test('a free or incomplete course has no vouchers', () => {
        const base = { totalFee: 5000, durationMonths: 3, joinedOn: '2026-12-01' }
        assert.deepEqual(buildSchedule({ ...base, totalFee: 0 }), [])
        assert.deepEqual(buildSchedule({ ...base, durationMonths: 0 }), [])
        assert.deepEqual(buildSchedule({ ...base, joinedOn: '' }), [])
        assert.deepEqual(buildSchedule({ ...base, joinedOn: '2026-02-30' }), [])
        assert.deepEqual(buildSchedule({ ...base, totalFee: 2 }), [], 'less than Rs. 1 a month')
        assert.deepEqual(buildSchedule({}), [])
    })
})

describe('vouchersDue', () => {
    const plan = buildSchedule({ totalFee: 60000, durationMonths: 6, courseStartDate: '', joinedOn: '2026-12-05' })

    test('nothing before the student was accepted', () => {
        assert.equal(vouchersDue(plan, '2026-12-04').length, 0)
    })

    test('the first voucher is due on the day of acceptance', () => {
        assert.deepEqual(vouchersDue(plan, '2026-12-05').map((e) => e.monthNumber), [1])
        assert.deepEqual(vouchersDue(plan, '2027-01-04').map((e) => e.monthNumber), [1])
    })

    test('the next voucher appears on the day the next month begins', () => {
        assert.deepEqual(vouchersDue(plan, '2027-01-05').map((e) => e.monthNumber), [1, 2])
        assert.deepEqual(vouchersDue(plan, '2027-02-05').map((e) => e.monthNumber), [1, 2, 3])
    })

    test('after the course ends all vouchers are due and never more than the plan has', () => {
        assert.equal(vouchersDue(plan, '2027-05-05').length, 6)
        assert.equal(vouchersDue(plan, '2035-01-01').length, 6)
    })

    test('a server that was off for months catches up: all missed vouchers are due', () => {
        assert.deepEqual(vouchersDue(plan, '2027-03-10').map((e) => e.monthNumber), [1, 2, 3, 4])
    })
})
