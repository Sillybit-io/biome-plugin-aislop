import { expect, test } from "bun:test"
import { join } from "node:path"
import { lintFixture } from "../../src/rule-test/lint-fixture.ts"

const rule = join(import.meta.dir, "no-catch-reports-success.ts")
const fixture = (name: string) => join(import.meta.dir, "fixtures", name)

test("noCatchReportsSuccess reports each catch that drops the error and returns success", async () => {
  const findings = await lintFixture(rule, fixture("invalid.ts"))
  const sorted = findings.toSorted((left, right) => left.line - right.line)
  expect(sorted).toEqual(
    [10, 19, 29, 37, 46, 56].map((line) => ({ rule: "noCatchReportsSuccess", line })),
  )
})

test("noCatchReportsSuccess still reports a try-finally whose try block returns only true or nothing", async () => {
  expect(await lintFixture(rule, fixture("invalid-finally.ts"))).toEqual(
    [8, 18].map((line) => ({ rule: "noCatchReportsSuccess", line })),
  )
})

test("noCatchReportsSuccess ignores failures, read errors, rethrows, inverted predicates and nested returns, with or without finally", async () => {
  expect(await lintFixture(rule, fixture("valid.ts"))).toEqual([])
})
