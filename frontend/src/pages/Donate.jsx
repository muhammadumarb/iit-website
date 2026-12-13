import React, { useState } from 'react'
import toast from 'react-hot-toast'
import { api } from '../lib/api'

const input =
    "w-full rounded-lg border border-deep/20 bg-white px-4 py-3 text-deep placeholder:text-deep/40 " +
    "focus:border-brand focus:outline-none focus:ring-2 focus:ring-brand/30 " +
    "read-only:cursor-not-allowed read-only:bg-mint/60"

const btn = "rounded-xl border-2 py-3 font-bold transition-colors "
const on = "border-brand bg-brand text-white"
const off = "border-deep/10 bg-mint/50 text-deep hover:border-brand"

const Donate = () => {
    const [selected, setSelected] = useState(0) // preset button ka amount
    const [custom, setCustom] = useState('')    // alag input ka amount

    // custom likha ho to wo, warna chuna hua button
    const amount = custom ? Number(custom) : selected
    const valid = amount >= 100

    const pick = (value) => {
        setSelected(value)
        setCustom('') // button dabane par custom input khali
    }

    const onCustom = (e) => {
        setCustom(e.target.value)
        setSelected(0) // custom likhne par buttons ka selection hat jaye
    }

    const [donor, setDonor] = useState({ donorName: '', email: '', mobile: '' })
    const [errors, setErrors] = useState({})
    const [busy, setBusy] = useState(false)

    const onDonor = (e) => {
        setDonor({ ...donor, [e.target.name]: e.target.value })
        setErrors({ ...errors, [e.target.name]: undefined })
    }

    // Sends the browser to Easypaisa. The server will confirm the payment with Easypaisa itself.
    const goToGateway = ({ action, fields }) => {
        const host = new URL(action).hostname
        if (!host.endsWith('.easypaisa.com.pk')) throw new Error('Unexpected payment address')

        const form = document.createElement('form')
        form.method = 'POST'
        form.action = action
        Object.entries(fields).forEach(([name, value]) => {
            const field = document.createElement('input')
            field.type = 'hidden'
            field.name = name
            field.value = value
            form.appendChild(field)
        })
        document.body.appendChild(form)
        form.submit()
    }

    const onSubmit = async (e) => {
        e.preventDefault()

        const found = {}
        if (donor.donorName.trim().length < 2) found.donorName = 'Please enter your name'
        if (!/^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(donor.email.trim())) found.email = 'Please enter a valid email'
        if (donor.mobile.trim() && !/^(?:\+92|0092|0)?3\d{9}$/.test(donor.mobile.replace(/[\s-]/g, ''))) found.mobile = 'Enter a valid mobile number like 03XX XXXXXXX'
        if (!Number.isInteger(amount) || amount < 100) found.amount = 'Enter a whole amount of at least Rs. 100'
        setErrors(found)
        if (Object.keys(found).length) return

        setBusy(true)
        try {
            const res = await api.post('/api/donations/initiate', {
                campaign: 'Education Support', amount, donorName: donor.donorName.trim(), email: donor.email.trim(), mobile: donor.mobile.trim(),
            })
            goToGateway(res.gateway)
        } catch (err) {
            setErrors(err.errors || {})
            toast.error(err.message)
            setBusy(false)
        }
    }

    const bad = (name) => (errors[name] ? ' !border-red-400' : '')
    const msg = (name) => errors[name] && <p role="alert" className="mt-1 text-sm text-red-600">{errors[name]}</p>

    return (
        <div className="bg-cloud">
            <div className="bg-deep text-white">
                <div className="mx-auto max-w-3xl px-4 py-14 text-center">
                    <h1 className="text-3xl font-bold text-white md:text-5xl">Donate & Help People</h1>
                    <p className="mt-3 text-lg text-white/80">100% transparent and secure donation system</p>
                </div>
            </div>

            <div className="mx-auto max-w-xl px-4 py-12">
                <form
                    onSubmit={onSubmit}
                    className="grid gap-6 rounded-2xl border border-deep/10 bg-white p-6 shadow-sm md:p-8"
                >
                    <div>
                        <label htmlFor="campaign" className="mb-1.5 block text-sm font-semibold text-deep">
                            Campaign
                        </label>
                        <input id="campaign" name="campaign" type="text" readOnly value="Education Support" className={input} />
                    </div>

                    <div>
                        <span className="mb-1.5 block text-sm font-semibold text-deep">Choose amount (Rs.)</span>
                        <div role="group" aria-label="Choose amount" className="grid grid-cols-2 gap-3 sm:grid-cols-4">
                            <button
                                type="button"
                                onClick={() => pick(500)}
                                className={`rounded-xl border-2 py-3 font-bold transition-colors ${selected === 500 ? "bg-blue-400 text-white border-blue-400" : "bg-white text-deep border-deep/10"
                                    }`}
                            >
                                500
                            </button>
                            <button type="button" onClick={() => pick(1000)} aria-pressed={selected === 1000}
                                className={`rounded-xl border-2 py-3 font-bold transition-colors ${selected === 1000 ? "bg-blue-400 text-white border-blue-400" : "bg-white text-deep border-deep/10"
                                    }`}>1,000</button>
                            <button type="button" onClick={() => pick(2000)} aria-pressed={selected === 2000}
                                className={`rounded-xl border-2 py-3 font-bold transition-colors ${selected === 2000 ? "bg-blue-400 text-white border-blue-400" : "bg-white text-deep border-deep/10"
                                    }`}>2,000</button>
                            <button type="button" onClick={() => pick(5000)} aria-pressed={selected === 5000}
                                className={`rounded-xl border-2 py-3 font-bold transition-colors ${selected === 5000 ? "bg-blue-400 text-white border-blue-400" : "bg-white text-deep border-deep/10"
                                    }`}>5,000</button>
                        </div>
                    </div>

                    <div>
                        <label htmlFor="amount" className="mb-1.5 block text-sm font-semibold text-deep">
                            Or enter a custom amount
                        </label>
                        <input
                            id="amount" name="amount" type="number" min="100" step="1"
                            placeholder="e.g. 3000" value={custom} onChange={onCustom}
                            className={input + bad('amount')}
                        />
                        {msg('amount')}
                    </div>

                    <div>
                        <label htmlFor="donorName" className="mb-1.5 block text-sm font-semibold text-deep">Your name</label>
                        <input id="donorName" name="donorName" type="text" autoComplete="name" value={donor.donorName} onChange={onDonor} className={input + bad('donorName')} />
                        {msg('donorName')}
                    </div>

                    <div className="grid gap-6 sm:grid-cols-2">
                        <div>
                            <label htmlFor="email" className="mb-1.5 block text-sm font-semibold text-deep">Email</label>
                            <input id="email" name="email" type="email" autoComplete="email" value={donor.email} onChange={onDonor} className={input + bad('email')} />
                            {msg('email')}
                        </div>
                        <div>
                            <label htmlFor="mobile" className="mb-1.5 block text-sm font-semibold text-deep">Mobile (optional)</label>
                            <input id="mobile" name="mobile" type="tel" placeholder="03XX XXXXXXX" autoComplete="tel" value={donor.mobile} onChange={onDonor} className={input + bad('mobile')} />
                            {msg('mobile')}
                        </div>
                    </div>

                    {/* Continue tabhi dikhe jab amount 100 ya zyada ho. Hatana ho to ye poora block delete karein. */}
                    {valid && (
                        <button
                            type="submit"
                            disabled={busy}
                            className="flex items-center justify-center gap-3 rounded-xl bg-blue-700 px-8 py-4 text-lg font-bold text-white transition-colors hover:bg-deep disabled:cursor-wait disabled:opacity-70"
                        >
                            {busy && <span className="h-5 w-5 animate-spin rounded-full border-2 border-white/40 border-t-white"></span>}
                            {busy ? 'Connecting to Easypaisa…' : 'Continue to Payment'}
                        </button>
                    )}

                    {!valid && (
                        <p className="text-center text-sm text-deep/70">Select an amount or enter at least Rs. 100.</p>
                    )}
                </form>
            </div>
        </div>
    )
}

export default Donate