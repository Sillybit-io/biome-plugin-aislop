import { expect, test } from "bun:test"
import { join } from "node:path"
import { lintFixture } from "../../src/rule-test/lint-fixture.ts"

const rule = join(import.meta.dir, "no-shouting-comment.ts")
const fixture = (name: string) => join(import.meta.dir, "fixtures", name)

test("noShoutingComment reports each comment that stresses a word in capitals once, at its line", async () => {
  const findings = await lintFixture(rule, fixture("invalid.ts"))
  const sorted = findings.toSorted((left, right) => left.line - right.line)
  const lines = [1, 3, 5, 7, 9, 14, 16, 17, 19, 21, 23, 25, 27, 29, 31, 33]
  expect(sorted).toEqual(lines.map((line) => ({ rule: "noShoutingComment", line })))
})

test("noShoutingComment ignores acronyms, markers, names, quotes, examples and all-capitals text", async () => {
  expect(await lintFixture(rule, fixture("valid.ts"))).toEqual([])
})

test("noShoutingComment still reports capitals that are a fixed phrase, not stress", async () => {
  expect(await lintFixture(rule, fixture("known-false-positive.ts"))).toEqual([
    { rule: "noShoutingComment", line: 1 },
    { rule: "noShoutingComment", line: 3 },
    { rule: "noShoutingComment", line: 5 },
  ])
})
