/** Adds two numbers. */
export function add(a: number, b: number): number {
  return a + b
}

// now() returns milliseconds
export const now = (): number => Date.now()

export const sample = "// ... rest of the code"

// see the rest of the docs
// Implement this interface to add a new backend
export interface Backend {
  name: string
}

// Fill in defaults for missing options
// Keep the existing code path for old clients
export function merge(options: { a?: number }, ...rest: { a?: number }[]): { a?: number } {
  // Same as above, but for the write path
  return Object.assign({ a: 1 }, options, ...rest)
}

// Rest of the implementation lives in parser.ts
export const parserFile = "parser.ts"

/**
 * Rest of the logic lives in the shared loader.
 * @example
 * load({ port: 1 }) // other fields unchanged
 */
export function load(options: { port: number }): { port: number } {
  return options
}
