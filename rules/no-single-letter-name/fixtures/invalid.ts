declare function load(): number[]
declare function parse(text: string): unknown

export const n = load().length
export const sorted = load().toSorted((a, b) => a - b)
export function total(prices: number[]): number {
  let sum = 0
  for (let i = 0; i < prices.length; i++) sum += prices[i] ?? 0
  return sum
}
export function read(text: string): unknown {
  try {
    return parse(text)
  } catch (e) {
    return String(e)
  }
}
export function f(): number {
  return 1
}
export function scale(x: number): number {
  return x * 2
}
export const [y] = load()
export const { length: z } = load()
export const doubled = load().map((v) => v * 2)
