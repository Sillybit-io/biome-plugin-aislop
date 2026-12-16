import { expect, test } from "bun:test"
import { join } from "node:path"
import { lintFixture } from "../../src/rule-test/lint-fixture.ts"

const rule = join(import.meta.dir, "no-catch-returns-fallback.ts")
const fixture = (name: string) => join(import.meta.dir, "fixtures", name)

test("noCatchReturnsFallback reports each catch that drops the error and returns an empty value, once", async () => {
  const findings = await lintFixture(rule, fixture("invalid.ts"))
  const sorted = findings.toSorted((left, right) => left.line - right.line)
  expect(sorted).toEqual(
    [9, 18, 26, 34, 42, 50, 59, 71, 80, 90, 99, 110, 119, 129, 140, 149, 160, 168].map((line) => ({
      rule: "noCatchReturnsFallback",
      line,
    })),
  )
})

test("noCatchReturnsFallback ignores parse guards, logs, success values, bare returns, read errors, rethrows and nonempty templates", async () => {
  expect(await lintFixture(rule, fixture("valid.ts"))).toEqual([])
})

test("noCatchReturnsFallback still reports a best-effort read that returns an empty list", async () => {
  expect(await lintFixture(rule, fixture("known-false-positive.ts"))).toEqual([
    { rule: "noCatchReturnsFallback", line: 7 },
  ])
})
