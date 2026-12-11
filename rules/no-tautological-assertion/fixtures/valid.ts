import { expect, test } from "bun:test"

const a = 1
test("real checks", () => {
  expect(a).toBe(1)
  expect(1).toBe(2)
  expect(1).toBeTruthy()
  expect(a + 1).toEqual(2)
})
