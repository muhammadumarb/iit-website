const crypto = require('crypto')

// ---- Easypaisa (Easypay hosted checkout) ----
// Config is read when used, not when the file loads, so .env changes and tests behave.
const BASE = {
    sandbox: 'https://easypaystg.easypaisa.com.pk/easypay',
    production: 'https://easypay.easypaisa.com.pk/easypay',
}

const config = () => ({
    mode: process.env.EASYPAISA_MODE === 'production' ? 'production' : 'sandbox',
    storeId: process.env.EASYPAISA_STORE_ID,
    hashKey: process.env.EASYPAISA_HASH_KEY, // 16 character AES key
    postBackURL: process.env.EASYPAISA_POSTBACK_URL,
    inquiryUrl: process.env.EASYPAISA_INQUIRY_URL,
    inquiryUser: process.env.EASYPAISA_INQUIRY_USER,
    inquiryPassword: process.env.EASYPAISA_INQUIRY_PASSWORD,
    accountNum: process.env.EASYPAISA_ACCOUNT_NUM,
})

const endpoint = (page) => `${BASE[config().mode]}/${page}`

exports.isConfigured = () => {
    const { storeId, hashKey, postBackURL } = config()
    return Boolean(storeId && hashKey && postBackURL && Buffer.byteLength(hashKey) === 16)
}

// Format follows the Easypay guide: sorted key=value pairs joined with &, AES-128-ECB, base64.
// Check this against the guide you received for your store.
const generateHash = (params) => {
    const str = Object.keys(params)
        .sort()
        .filter((k) => params[k] !== undefined && params[k] !== '')
        .map((k) => `${k}=${params[k]}`)
        .join('&')

    const cipher = crypto.createCipheriv('aes-128-ecb', Buffer.from(config().hashKey, 'utf8'), null)
    return Buffer.concat([cipher.update(str, 'utf8'), cipher.final()]).toString('base64')
}

// Step 1: the fields the browser must POST to Easypay to start a payment.
exports.createEasypaisaPayment = ({ reference, amount, email, mobile }) => {
    const { storeId, postBackURL } = config()
    const fields = {
        storeId,
        amount: Number(amount).toFixed(1),
        postBackURL,
        orderRefNum: String(reference),
        paymentMethod: 'InitialRequest',
        autoRedirect: '1',
        ...(email && { emailAddr: email }),
        ...(mobile && { mobileNum: mobile }),
    }
    fields.merchantHashedReq = generateHash(fields)
    return { action: endpoint('Index.jsf'), method: 'POST', fields }
}

// Step 2: Easypay calls our postBackURL with an auth_token; it must be posted back to Confirm.jsf.
exports.buildConfirmForm = (authToken) => ({
    action: endpoint('Confirm.jsf'),
    method: 'POST',
    fields: { auth_token: authToken, postBackURL: config().postBackURL },
})

// Step 3: ask Easypaisa directly whether the order was paid.
// The data in the browser redirect is never trusted, because anyone can type a URL.
// Returns { state: 'paid' | 'failed' | 'pending' | 'unavailable', transactionId, amount }.
//
// NOTE: the request/response shape below follows Easypaisa's "inquire transaction" API.
// It could not be tested against the live gateway, so confirm the URL, headers and field
// names with your Easypaisa integration guide before going live.
exports.verifyTransaction = async ({ reference }) => {
    const { inquiryUrl, inquiryUser, inquiryPassword, storeId, accountNum } = config()
    if (!inquiryUrl || !inquiryUser || !inquiryPassword) return { state: 'unavailable' }

    try {
        const response = await fetch(inquiryUrl, {
            method: 'POST',
            headers: {
                'Content-Type': 'application/json',
                Credentials: Buffer.from(`${inquiryUser}:${inquiryPassword}`).toString('base64'),
            },
            body: JSON.stringify({ orderId: reference, storeId, accountNum }),
            signal: AbortSignal.timeout(10000),
        })
        if (!response.ok) return { state: 'unavailable' }

        const data = await response.json()
        if (String(data.orderId || data.orderRefNum) !== String(reference)) return { state: 'unavailable' }

        const status = String(data.transactionStatus || '').toUpperCase()
        const amount = Number(data.transactionAmount ?? data.amount)
        const transactionId = data.transactionId ? String(data.transactionId) : null

        if (status === 'PAID' || status === 'SUCCESS') return { state: 'paid', transactionId, amount }
        if (status === 'FAILED' || status === 'DECLINED' || status === 'EXPIRED') return { state: 'failed', transactionId, amount }
        return { state: 'pending' }
    } catch (error) {
        console.error('Easypaisa inquiry failed:', error.message)
        return { state: 'unavailable' }
    }
}
