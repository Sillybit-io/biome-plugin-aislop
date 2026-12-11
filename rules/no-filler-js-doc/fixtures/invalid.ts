/**
 * Loads a user.
 * @param userId - the user id
 */
export const loadUser = (userId: string) => userId
/** @param {string} userName The user name. */
export const greet = (userName: string) => userName
/** @param [pageSize=20] - a page size */
export const page = (pageSize = 20) => pageSize
/** @param options.timeout - the timeout */
export const wait = (options: { timeout: number }) => options.timeout
/** @returns the result */
export const compute = () => 1
/** @returns {Promise<number>} The data. */
export const fetchCount = async () => 1
/** This function is used to load the config. */
export const loadConfig = () => ({})
/** @param user_id the user id */
export const byId = (user_id: string) => user_id
/**
 * @param userId - the
 *   user id
 */
export const wrapped = (userId: string) => userId
/** @return {number} the value */
export const value = () => 1
