import { expect, test } from "bun:test"
import { join } from "node:path"
import { lintFixture } from "../../src/rule-test/lint-fixture.ts"

const rule = join(import.meta.dir, "no-missing-match-equality.ts")
const fixture = (name: string) => join(import.meta.dir, "fixtures", name)

test("noMissingMatchEquality reports each equality of two optional captures once, at its first line", async () => {
  const findings = await lintFixture(rule, fixture("invalid.ts"))
  const sorted = findings.toSorted((left, right) => left.line - right.line)
  const lines = [7, 8, 9, 10, 11, 12, 13, 21, 22, 23, 24, 25, 26]
  expect(sorted).toEqual(lines.map((line) => ({ rule: "noMissingMatchEquality", line })))
})

test("noMissingMatchEquality reports two missing captures until one is saved and checked", async () => {
  expect(await lintFixture(rule, fixture("missing-captures.ts"))).toEqual([
    { rule: "noMissingMatchEquality", line: 7 },
  ])
})

test("noMissingMatchEquality ignores negation, other indexes, one optional side, saved values and match calls", async () => {
  expect(await lintFixture(rule, fixture("valid.ts"))).toEqual([])
})

test("noMissingMatchEquality still reports a test that wants both captures to be missing", async () => {
  expect(await lintFixture(rule, fixture("known-false-positive.ts"))).toEqual([
    { rule: "noMissingMatchEquality", line: 7 },
  ])
})
