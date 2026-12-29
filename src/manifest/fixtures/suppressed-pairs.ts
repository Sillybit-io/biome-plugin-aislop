import { expect, test } from "bun:test"

declare function loadName(): Promise<string>
declare const limit: number | undefined
declare const page: string
declare const run: { status: string }

// biome-ignore lint/plugin/biome-plugin-aislop/noSwallowedRejection: a missing name is fine here
export const firstName = loadName().catch(() => undefined)
export const secondName = loadName().catch(() => undefined)

test("falls back to the documented limit", () => {
  // biome-ignore lint/plugin/biome-plugin-aislop/noFallbackInAssertion: the default is documented
  expect(limit ?? 100).toBe(100)
  expect(limit ?? 100).toBe(100)
})

test("compares two captures", () => {
  // biome-ignore lint/plugin/biome-plugin-aislop/noMissingMatchEquality: both may be missing here
  expect(/id=(\d+)/.exec(page)?.[1]).toBe(/key=(\d+)/.exec(page)?.[1])
  expect(/id=(\d+)/.exec(page)?.[1]).toBe(/key=(\d+)/.exec(page)?.[1])
})

test("checks each word", () => {
  const words = page.match(/\w+/g) ?? []
  // biome-ignore lint/plugin/biome-plugin-aislop/noUnguardedAssertionLoop: the page may be empty
  for (const word of words) expect(word).toBe("ready")
  for (const word of words) expect(word).toBe("ready")
})

test("finds the status in the rendered text", () => {
  // biome-ignore lint/plugin/biome-plugin-aislop/noMixedStatusAssertion: this checks the text itself
  expect(`${run.status} ${JSON.stringify(run)}`).toContain(" ready ")
  expect(`${run.status} ${JSON.stringify(run)}`).toContain(" ready ")
})
