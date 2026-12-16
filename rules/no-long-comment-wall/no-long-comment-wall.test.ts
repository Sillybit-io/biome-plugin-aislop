import { expect, test } from "bun:test"
import { join } from "node:path"
import { lintFixture } from "../../src/rule-test/lint-fixture.ts"

const rule = join(import.meta.dir, "no-long-comment-wall.ts")
const fixture = (name: string) => join(import.meta.dir, "fixtures", name)

test("noLongCommentWall reports each run of five or more `//` lines once, at its first line", async () => {
  const findings = await lintFixture(rule, fixture("invalid.ts"))
  const sorted = findings.toSorted((left, right) => left.line - right.line)
  const lines = [2, 11, 20]
  expect(sorted).toEqual(lines.map((line) => ({ rule: "noLongCommentWall", line })))
})

test("noLongCommentWall ignores file headers, short runs, doc blocks and commented-out code", async () => {
  expect(await lintFixture(rule, fixture("valid.ts"))).toEqual([])
})

test("noLongCommentWall still reports a long comment that explains a real trap", async () => {
  expect(await lintFixture(rule, fixture("known-false-positive.ts"))).toEqual([
    { rule: "noLongCommentWall", line: 2 },
  ])
})
