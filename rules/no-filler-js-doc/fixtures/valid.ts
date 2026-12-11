/** @param userId - the user id, or null for guests */
export const loadUser = (userId: string | null) => userId
/** @param timeoutMs - the timeout in milliseconds */
export const wait = (timeoutMs: number) => timeoutMs
/** @param retries - the retries, from 0 to 5 */
export const retry = (retries: number) => retries
/** @param name - the name; must be unique per team */
export const rename = (name: string) => name
/** @returns the result, or undefined when the cache is cold */
export const cached = () => undefined
/** @returns the user's display name */
export const displayName = () => "Ada"
/**
 * @param userId - the user id
 *   or null for guests
 */
export const wrapped = (userId: string | null) => userId
// This function is used to load the config, see noNarratorComment
export const loadConfig = () => ({})
/* @param userId - the user id */
export const plainBlock = (userId: string) => userId
/** @param userId */
export const bare = (userId: string) => userId
/** @param id - the identifier the gateway issued */
export const issued = (id: string) => id
/**
 * Formats a price.
 * @example
 * This function is used to format(1) in docs
 */
export const format = (price: number) => `${price}`
