import { expect, test } from "bun:test"
import { join } from "node:path"
import { lintFixture } from "../../src/rule-test/lint-fixture.ts"

const rule = join(import.meta.dir, "no-commented-out-code.ts")
const fixture = (name: string) => join(import.meta.dir, "fixtures", name)

test("noCommentedOutCode reports each stack of four code lines once, at its first code line", async () => {
  const findings = await lintFixture(rule, fixture("invalid.ts"))
  const sorted = findings.toSorted((left, right) => left.line - right.line)
  const lines = [2, 7, 13, 18]
  expect(sorted).toEqual(lines.map((line) => ({ rule: "noCommentedOutCode", line })))
})

test("noCommentedOutCode ignores short stacks, labelled examples, JSDoc and prose", async () => {
  expect(await lintFixture(rule, fixture("valid.ts"))).toEqual([])
})

test("noCommentedOutCode still reports the usage snippet its guards cannot tell apart", async () => {
  expect(await lintFixture(rule, fixture("known-false-positive.ts"))).toEqual([
    { rule: "noCommentedOutCode", line: 2 },
  ])
})
