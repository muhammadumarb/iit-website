// Error we throw on purpose; the error handler turns it into a JSON response.
class AppError extends Error {
    constructor(status, message, errors) {
        super(message)
        this.status = status
        this.errors = errors // optional { field: "message" } map for forms
    }
}

module.exports = AppError
