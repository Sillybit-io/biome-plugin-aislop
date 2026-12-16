import { expect, test } from "bun:test"
import { join } from "node:path"
import { lintFixture } from "../../src/rule-test/lint-fixture.ts"

const rule = join(import.meta.dir, "no-hedging-comment.ts")
const fixture = (name: string) => join(import.meta.dir, "fixtures", name)

test("noHedgingComment reports each hedging comment once, at its line", async () => {
  const findings = await lintFixture(rule, fixture("invalid.ts"))
  const sorted = findings.toSorted((left, right) => left.line - right.line)
  const lines = [1, 3, 5, 7, 9, 10, 12, 13, 17]
  expect(sorted).toEqual(lines.map((line) => ({ rule: "noHedgingComment", line })))
})

test("noHedgingComment ignores its known false positives", async () => {
  expect(await lintFixture(rule, fixture("valid.ts"))).toEqual([])
})

test("noHedgingComment still reports the plain statement its guards cannot tell apart", async () => {
  expect(await lintFixture(rule, fixture("known-false-positive.ts"))).toEqual([
    { rule: "noHedgingComment", line: 2 },
  ])
})
