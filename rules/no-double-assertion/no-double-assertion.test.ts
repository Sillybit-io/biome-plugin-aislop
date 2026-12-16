import { expect, test } from "bun:test"
import { join } from "node:path"
import { lintFixture } from "../../src/rule-test/lint-fixture.ts"

const rule = join(import.meta.dir, "no-double-assertion.grit")
const fixture = (name: string) => join(import.meta.dir, "fixtures", name)

test("noDoubleAssertion reports each marked line once", async () => {
  const findings = await lintFixture(rule, fixture("invalid.ts"))
  const sorted = findings.toSorted((left, right) => left.line - right.line)
  expect(sorted).toEqual([4, 5, 6].map((line) => ({ rule: "noDoubleAssertion", line })))
})

test("noDoubleAssertion ignores its known false positives", async () => {
  expect(await lintFixture(rule, fixture("valid.ts"))).toEqual([])
})

test("noDoubleAssertion still reports the generic helper its guards cannot tell apart", async () => {
  expect(await lintFixture(rule, fixture("known-false-positive.ts"))).toEqual([
    { rule: "noDoubleAssertion", line: 2 },
  ])
})
