import { expect, test } from "bun:test"
import { join } from "node:path"
import { lintFixture } from "../../src/rule-test/lint-fixture.ts"

const rule = join(import.meta.dir, "no-narrator-comment.ts")
const fixture = (name: string) => join(import.meta.dir, "fixtures", name)

test("noNarratorComment reports each narrating comment once, at its line", async () => {
  const findings = await lintFixture(rule, fixture("invalid.ts"))
  const sorted = findings.toSorted((left, right) => left.line - right.line)
  const lines = [1, 3, 5, 7, 9, 11, 13, 15, 17, 19, 21]
  expect(sorted).toEqual(lines.map((line) => ({ rule: "noNarratorComment", line })))
})

test("noNarratorComment ignores JSDoc, wrapped lines, quotes and other openers", async () => {
  expect(await lintFixture(rule, fixture("valid.ts"))).toEqual([])
})

test("noNarratorComment still reports the design note its guards cannot tell apart", async () => {
  expect(await lintFixture(rule, fixture("known-false-positive.ts"))).toEqual([
    { rule: "noNarratorComment", line: 2 },
  ])
})
