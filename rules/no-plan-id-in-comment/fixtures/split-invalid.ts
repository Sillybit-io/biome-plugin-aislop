// Drop stale rows first (SIL-57,
// T4)
export const stale = false

// Drop stale rows first (SIL-57,
// T4)
export const staleAgain = false

export function warm() {
  // Keep the cache warm (see the queue (backoff
  // and MH2) before
  // MH3) on every start
  return true // Runs once (B12)
}

// Retry once (T27) before giving up (see
// the queue, T28)
export const retries = 1
// The header (T6, or
// the T7 (cleanup)) is optional
export const header = undefined
// One group (SIL-1,
// G2) and another (SIL-2,
// G3) in one run
export const groups = 2
/* A block comes first */
// The queue drains (see
// X4)
export const drains = true
// Retry (T27) or stop (T28 and
// the queue)
export const stop = true
// Nested groups (T4 for the table
// (and the index
// T5)) report once
export const nested = true
