import { expect, test } from "bun:test"
import { join } from "node:path"
import { lintFixture } from "../../src/rule-test/lint-fixture.ts"

const rule = join(import.meta.dir, "no-plan-id-in-comment.ts")
const fixture = (name: string) => join(import.meta.dir, "fixtures", name)

test("noPlanIdInComment reports each comment that cites a plan step id once, at its line", async () => {
  const findings = await lintFixture(rule, fixture("invalid.ts"))
  const sorted = findings.toSorted((left, right) => left.line - right.line)
  const lines = [1, 3, 5, 7, 9, 11, 16, 18, 20]
  expect(sorted).toEqual(lines.map((line) => ({ rule: "noPlanIdInComment", line })))
})

test("noPlanIdInComment ignores issue keys, names, quotes, examples and ids outside parentheses", async () => {
  expect(await lintFixture(rule, fixture("valid.ts"))).toEqual([])
})

test("noPlanIdInComment still reports a short label in parentheses that is not a plan id", async () => {
  expect(await lintFixture(rule, fixture("known-false-positive.ts"))).toEqual([
    { rule: "noPlanIdInComment", line: 1 },
    { rule: "noPlanIdInComment", line: 3 },
  ])
})
