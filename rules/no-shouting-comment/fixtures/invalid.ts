// The cache is NOT shared
export const cache = new Map<string, string>()
// call this ONE time per request
export function init(): void {}
/** NEVER call this from a worker. */
export function load(): void {}
// IMPORTANT: keep the order of these keys
export const keys = ["a", "b"]
/*
 * Reads the file once.
 * It MUST run before start.
 */
export function prepare(): void {}
// clears ALL entries, NOT just the stale ones
export function clear(): void {}
export const limit = 5 // EXACTLY five, not more
// returns NONE when the list is empty.
export const none = null
// uses the SAME key as the reader
export const key = "k"
// runs ONCE per boot
export const boot = 1
// read THIS value, not the cached one
export const fresh = 2
// flush BEFORE the socket closes
export const flush = 3
// the FIRST entry wins
export const first = 4
// the LAST entry is dropped
export const last = 5
// keeps the CURRENT session
export const session = 6
// fetches the LATEST build
export const build = 7
