// Small helpers for reading form values that may arrive as strings (multipart) or JSON.
const toBool = (value) => value === true || value === 'true' || value === 'on' || value === '1'

const toIconName = (value, fallback = 'FaCode') =>
    typeof value === 'string' && /^(Fa|Md)[A-Za-z0-9]{1,40}$/.test(value) ? value : fallback

module.exports = { toBool, toIconName }
