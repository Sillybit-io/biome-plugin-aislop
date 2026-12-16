// Retry once before giving up (T27)
export const retries = 1
// Keep the cache warm (MH2, MH3; G2)
export const warm = true
// Drop stale rows first (SIL-57, T4)
export const stale = false
// T27: cache the token for one hour
export const tokenHours = 1
/* The header is optional (B12) */
export const header = undefined
/**
 * Reads the config once.
 * Later calls reuse it (FL3).
 */
export const config = {}
// MN10 (by the owner): skip test titles
export const titles = false
// The queue drains in order (see X4 and P2)
export const drains = true
// Keep warm (T27 (cleanup))
export const keepWarm = true
