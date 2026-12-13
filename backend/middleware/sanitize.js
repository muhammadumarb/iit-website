// Removes Mongo operator keys ("$where", "a.b") from JSON bodies before they reach a controller.
const clean = (value) => {
    if (Array.isArray(value)) return value.map(clean)
    if (value && typeof value === 'object') {
        const result = {}
        for (const [key, inner] of Object.entries(value)) {
            if (key.startsWith('$') || key.includes('.')) continue
            result[key] = clean(inner)
        }
        return result
    }
    return value
}

module.exports = (req, res, next) => {
    if (req.body) req.body = clean(req.body)
    next()
}
