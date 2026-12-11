import { expect, test } from "bun:test"

declare const given: number | undefined
declare const defaults: number
declare const flag: boolean
declare const value: number
declare const other: number
declare const user: { age: number } | undefined
declare function run(input: number): number

function withDefault(input?: number): number {
  return input ?? defaults
}

test("fallbacks outside assertions", () => {
  const input = given ?? defaults
  expect(run(input)).toBe(2)
  const n = flag ? 1 : 0
  expect(n).toBe(1)
  expect(value).toBe(other)
  expect(withDefault(given)).toBe(defaults)
  expect(flag ? value : other).toBe(value)
  expect(() => run(given ?? 0)).not.toThrow()
  expect(user?.age).toBe(30)
  run(given ?? (flag ? 1 : 0))
})
