import { expect, test } from "bun:test"
import { join } from "node:path"
import { lintFixture } from "../../src/rule-test/lint-fixture.ts"

const rule = join(import.meta.dir, "no-dated-history-comment.ts")
const fixture = (name: string) => join(import.meta.dir, "fixtures", name)

test("noDatedHistoryComment reports each dated history comment once, at its line", async () => {
  const findings = await lintFixture(rule, fixture("invalid.ts"))
  const sorted = findings.toSorted((left, right) => left.line - right.line)
  expect(sorted).toEqual([1, 3, 5, 7, 8].map((line) => ({ rule: "noDatedHistoryComment", line })))
})

test("noDatedHistoryComment ignores dates without history and dates kept on purpose", async () => {
  expect(await lintFixture(rule, fixture("valid.ts"))).toEqual([])
})
