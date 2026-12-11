import { expect, test } from "bun:test"

test("always passes", () => {
  expect(1).toBe(1)
  expect("ok").toEqual("ok")
  expect(true).toStrictEqual(true)
  expect(null).toBe(null)
})
