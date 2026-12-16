import { expect, test } from "bun:test"
import { join } from "node:path"
import { lintFixture } from "../../src/rule-test/lint-fixture.ts"

const rule = join(import.meta.dir, "no-file-summary-comment.ts")
const fixture = (name: string) => join(import.meta.dir, "fixtures", name)

test("noFileSummaryComment reports each summary header once, at its first line", async () => {
  const findings = await lintFixture(rule, fixture("invalid.ts"))
  const sorted = findings.toSorted((left, right) => left.line - right.line)
  const lines = [1, 3, 5, 7, 9, 12, 14]
  expect(sorted).toEqual(lines.map((line) => ({ rule: "noFileSummaryComment", line })))
})

test("noFileSummaryComment passes headers that give a reason, legal and tool lines, and later comments", async () => {
  expect(await lintFixture(rule, fixture("valid.ts"))).toEqual([])
})

test("noFileSummaryComment passes a comment attached to the first declaration", async () => {
  expect(await lintFixture(rule, fixture("valid-attached.ts"))).toEqual([])
})

test("noFileSummaryComment still reports a one-sentence header that states a fact", async () => {
  expect(await lintFixture(rule, fixture("known-false-positive.ts"))).toEqual([
    { rule: "noFileSummaryComment", line: 1 },
  ])
})
