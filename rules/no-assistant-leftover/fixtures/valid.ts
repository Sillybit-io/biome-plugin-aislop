/** Adds two numbers. */
export function add(a: number, b: number): number {
  return a + b
}

// now() returns milliseconds
export const now = (): number => Date.now()

export const sample = "I hope this helps! Let me know if you need more."

// see the rest of the docs
// Treat this as an AI provider error and retry once
export const retries = 1

// The queue certainly drains before shutdown
// Let me explain the order: reads first, then writes
export const order = ["read", "write"]

// Strip "As an AI language model" from replies
// Here is the complete list of locales
// Returns the rows as requested by the caller
export const locales = ["en", "de"]
