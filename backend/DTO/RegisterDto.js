// The only user fields the API ever sends to the frontend.
class USERDTO {
    constructor(user) {
        this._id = user._id
        this.name = user.name
        this.email = user.email
        this.role = user.role
        this.created_at = user.createdAt
    }
}

module.exports = USERDTO
