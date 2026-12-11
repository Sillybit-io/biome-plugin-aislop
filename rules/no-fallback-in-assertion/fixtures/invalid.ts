import { expect, test } from "bun:test"

declare const list: string[]
declare const limit: number | undefined
declare const user: { age: number } | undefined
declare const score: number
declare const load: () => Promise<number | undefined>
test("fallbacks inside assertions", async () => {
  expect(list.at(0) ?? "none").toBe("a")
  expect(score).toBeLessThan(limit ?? 100)
  expect(user ? user.age : 0).toBe(30)
  expect(score).not.toBe(user === undefined ? 0 : score)
  await expect(load()).resolves.toBe(limit ?? 1)
  await expect(load()).resolves.not.toEqual(user ? "yes" : score)
  expect(score + (limit ?? 0)).toBe(110)
})
