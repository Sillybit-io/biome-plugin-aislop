import { expect, test } from "bun:test"
import { join } from "node:path"
import { lintFixture } from "../../src/rule-test/lint-fixture.ts"

const rule = join(import.meta.dir, "no-restating-comment.ts")
const fixture = (name: string) => join(import.meta.dir, "fixtures", name)

test("noRestatingComment reports each comment that only restates the next statement", async () => {
  const findings = await lintFixture(rule, fixture("invalid.ts"))
  const sorted = findings.toSorted((left, right) => left.line - right.line)
  const lines = [1, 4, 6, 8, 10, 12, 14, 16, 20, 24, 28, 32]
  expect(sorted).toEqual(lines.map((line) => ({ rule: "noRestatingComment", line })))
})

test("noRestatingComment ignores reasons, conditions, wrapped lines and other names", async () => {
  expect(await lintFixture(rule, fixture("valid.ts"))).toEqual([])
})

test("noRestatingComment still reports a section label its guards cannot tell apart", async () => {
  expect(await lintFixture(rule, fixture("known-false-positive.ts"))).toEqual([
    { rule: "noRestatingComment", line: 3 },
  ])
})
