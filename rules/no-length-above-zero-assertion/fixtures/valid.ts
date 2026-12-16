import { expect, test } from "bun:test"

const list = ["alpha", "beta", "gamma"]

test("claims that name the items or the count", () => {
  expect(list.length).toBeGreaterThan(2)
  expect(list).toHaveLength(3)
  expect(list.length).toBeGreaterThanOrEqual(3)
  expect(list.length, "three names").toBeGreaterThan(1)
  expect(list.length).toBe(3)
  expect(list.length).toBeLessThan(10)
  expect(list).toContain("alpha")
})
