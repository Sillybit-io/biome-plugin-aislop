import { expect, test } from "bun:test"
import { join } from "node:path"
import { lintFixture } from "../../src/rule-test/lint-fixture.ts"

const rule = join(import.meta.dir, "no-value-history-in-comment.ts")
const fixture = (name: string) => join(import.meta.dir, "fixtures", name)

test("noValueHistoryInComment reports each comment that records an old value once, at its line", async () => {
  const findings = await lintFixture(rule, fixture("invalid.ts"))
  const sorted = findings.toSorted((left, right) => left.line - right.line)
  const lines = [1, 3, 5, 7, 9, 11, 12, 17, 19, 21]
  expect(sorted).toEqual(lines.map((line) => ({ rule: "noValueHistoryInComment", line })))
})

test("noValueHistoryInComment ignores words after was, run-time states and examples", async () => {
  expect(await lintFixture(rule, fixture("valid.ts"))).toEqual([])
})
