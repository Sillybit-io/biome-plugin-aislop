import { expect, test } from "bun:test"

const rows = ["alpha", "beta"]
const found = { items: ["alpha"] }

test("claims that a list is not empty", () => {
  expect(rows.length).toBeGreaterThan(0)
  expect(rows.length, "rows were loaded").toBeGreaterThan(0)
  expect(found.items.length).toBeGreaterThanOrEqual(1)
  expect(found.items.length, "the search found a match").toBeGreaterThanOrEqual(1)
  expect(Object.keys(found).length).toBeGreaterThan(0)
})
