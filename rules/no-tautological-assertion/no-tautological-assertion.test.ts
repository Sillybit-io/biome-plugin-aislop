import { expect, test } from "bun:test"
import { join } from "node:path"
import { lintFixture } from "../../src/rule-test/lint-fixture.ts"

const rule = join(import.meta.dir, "no-tautological-assertion.grit")
const fixture = (name: string) => join(import.meta.dir, "fixtures", name)

test("noTautologicalAssertion reports each marked line once", async () => {
  const findings = await lintFixture(rule, fixture("invalid.ts"))
  const sorted = findings.toSorted((left, right) => left.line - right.line)
  expect(sorted).toEqual([4, 5, 6, 7].map((line) => ({ rule: "noTautologicalAssertion", line })))
})

test("noTautologicalAssertion ignores its known false positives", async () => {
  expect(await lintFixture(rule, fixture("valid.ts"))).toEqual([])
})
