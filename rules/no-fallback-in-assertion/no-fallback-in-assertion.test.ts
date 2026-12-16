import { expect, test } from "bun:test"
import { join } from "node:path"
import { lintFixture } from "../../src/rule-test/lint-fixture.ts"

const rule = join(import.meta.dir, "no-fallback-in-assertion.grit")
const fixture = (name: string) => join(import.meta.dir, "fixtures", name)

test("noFallbackInAssertion reports each fallback inside an assertion once, at its line", async () => {
  const findings = await lintFixture(rule, fixture("invalid.ts"))
  const sorted = findings.toSorted((left, right) => left.line - right.line)
  const lines = [9, 10, 11, 12, 13, 14, 15]
  expect(sorted).toEqual(lines.map((line) => ({ rule: "noFallbackInAssertion", line })))
})

test("noFallbackInAssertion ignores fallbacks in setup, helpers and callbacks", async () => {
  expect(await lintFixture(rule, fixture("valid.ts"))).toEqual([])
})
