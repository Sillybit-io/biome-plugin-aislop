import { expect, test } from "bun:test"
import { join } from "node:path"
import { lintFixture } from "../../src/rule-test/lint-fixture.ts"

const rule = join(import.meta.dir, "no-constant-alias.grit")
const fixture = (name: string) => join(import.meta.dir, "fixtures", name)

test("noConstantAlias reports each const that only renames another constant once", async () => {
  const findings = await lintFixture(rule, fixture("invalid.ts"))
  const sorted = findings.toSorted((left, right) => left.line - right.line)
  const lines = [2, 4, 5, 6, 8, 11]
  expect(sorted).toEqual(lines.map((line) => ({ rule: "noConstantAlias", line })))
})

test("noConstantAlias ignores member access, expressions, destructuring, lower-case names and let", async () => {
  expect(await lintFixture(rule, fixture("valid.ts"))).toEqual([])
})
