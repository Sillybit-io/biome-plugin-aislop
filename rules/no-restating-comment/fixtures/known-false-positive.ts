// A section label above a group of lines reads like a comment on the first line alone.

// Create users
const users = createUsers()
const admins = createAdmins(users)
export const everyone = [...users, ...admins]
