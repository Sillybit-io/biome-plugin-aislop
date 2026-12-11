// Timeout 30 s (was 10)
export const timeout = 30
// v2.1 returned an array here
export const items: string[] = []
// Default mode was "auto" before the rewrite
export const mode = "manual"
// The page size used to be 50
export const pageSize = 25
// Retries changed from 3 to 5
export const retries = 5
export const delay = 200 // previously 500
/**
 * Loads the user.
 * Renamed (was fetchUser).
 */
export function loadUser(): void {}
// Version 1.4 sent the id as a number
export const idType = "string"
// Was 0.5 in the beta
export const ratio = 0.25
// Skip when empty; the limit was 10
export const limit = 20
