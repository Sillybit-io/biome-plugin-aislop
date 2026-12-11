/**
 * Adds two numbers.
 *
 * @param a - the first number
 * @param b - the second number
 */
export function add(a: number, b: number): number {
  return a + b
}

// a - b
export const sub = (a: number, b: number): number => a - b

/** */
export const empty = {}

// https://example.org/docs/a--b
// x == y and a -> b
export const arrow = "->"

/* --- short --- */
export const short = true

// Usage
// -----
// Call run() once per file.
export const usage = "run"

/**
 * Parses the input.
 * ----
 * Returns a number.
 */
export const parse = (input: string): number => Number(input)
