import { expect } from "bun:test"

declare const left: number | undefined
declare const right: number | undefined
declare const flag: boolean
declare const load: () => Promise<number | undefined>

expect(left ?? 1).toBe(right ?? 2)
expect(left ?? right ?? 1).toBe(1)
expect(1).toBe(left ?? (right ?? 2))
expect([1, 2]).toEqual([left ?? 1, right ?? 2])
expect(left, "message").toBe(right ?? 1)
expect(1).toBe(flag ? (left ?? 1) : 2)
expect(1).toBe((flag ? 1 : left))
expect(1).toBe(flag ? 1 : flag ? 2 : 3)
expect([1]).toEqual(expect.arrayContaining([left ?? 1]))
expect(() => left ?? 1, "message").not.toBe(right ?? 1)
await expect(load())
  .resolves
  .not
  .toBe(flag ? 1n : right)
expect(1)["toBe"](left ?? 1)
expect.soft(left ?? 1).toBe(right ?? 1)
expect(1).toBe(flag ? -1 : left)
expect(1).toBe(function read() { return left ?? 1 })
expect(expect(left ?? 1)).toBe(1)
expect([1]).toEqual([expect(1).toBe(left ?? 1), right ?? 1])
expect(1).toEqual(expect(left ?? 1).toBe(right ?? 2))
expect(1).toEqual(expect(1).toEqual(expect(left ?? 1).toBe(right ?? 2)))
expect([1]).toEqual([() => expect(left ?? 1), expect(right ?? 2)])
expect([1]).toEqual([left ?? 1, expect(left ?? 1)])
