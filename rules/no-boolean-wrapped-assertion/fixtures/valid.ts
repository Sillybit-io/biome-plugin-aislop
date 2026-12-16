import { expect, test } from "bun:test"

const title = "ready to ship"
const seen = new Set(["alpha"])
const flag = seen.size > 0

test("checks that print their values", () => {
  expect(title.includes("ready")).toBe(true)
  expect([1, 2].some((count) => count > 1)).toBe(true)
  expect([1, 2].every((count) => count > 0)).toBe(true)
  expect(flag).toBe(true)
  expect(title).toStartWith("ready")
  expect(seen).toContain("alpha")
  expect(seen.has("alpha")).toBeTruthy()
})
