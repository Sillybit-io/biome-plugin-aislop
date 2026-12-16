import { expect, test } from "bun:test"

const title = "ready to ship"
const seen = new Set(["alpha"])
const names = new Map([["alpha", 1]])

test("wrapped checks", () => {
  expect(title.startsWith("ready")).toBe(true)
  expect(title.endsWith("ship")).toBe(false)
  expect(seen.has("alpha")).not.toBe(true)
  expect(title.startsWith("ship")).not.toBe(true)
  expect(title.endsWith("ready")).toBe(true)
  expect(seen.has("beta")).toBe(false)
  expect(names.has("alpha")).toEqual(true)
  expect(title.startsWith("ready", 0)).toStrictEqual(true)
})
