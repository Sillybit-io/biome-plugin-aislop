import { expect } from "bun:test"

declare const value: number | undefined
declare const flag: boolean

await expect(Promise.resolve(2)).resolves.not.toBe(
  value ?? 1,
);
expect(1).toBe(value ?? 1 ,)
expect(1).toBe(flag ? 1 : value,)
expect(value ?? 1,).toBe(1)
expect([1]).toEqual([value ?? 1,],)
expect(1).toBe(Number(value ?? 1,))
expect(1).toBe(value ?? 1)
expect(1).toBe((value ?? 1),)
expect(1, "one").toBe(value ?? 1, 2,)
expect([1, 1]).toEqual([1, value ?? 1,])
expect([1]).toEqual([value ?? 1,,])
expect({ one: 1 }).toEqual({ one: value ?? 1, })
