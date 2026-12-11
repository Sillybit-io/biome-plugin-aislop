/** Adds two numbers. */
export function add(a: number, b: number): number {
  return a + b
}

/**
 * Updated whenever the cache is cleared.
 */
export const cache = { lastCleared: 0 }

// now() returns milliseconds
export const now = (): number => Date.now()

export const sample = "// Added retry logic"

// see the rest of the docs
// Fixed-size buffer for the reader
export const buffer = new Uint8Array(16)

// Keep the added entries sorted
export const entries: string[] = []

// Removed items stay in the trash
export const trash: string[] = []

// Entries are flushed in order and
// added once the queue drains
export const queue: string[] = []
