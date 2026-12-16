import { expect, test } from "bun:test"
import { join } from "node:path"
import { lintFixture } from "../../src/rule-test/lint-fixture.ts"

const rule = join(import.meta.dir, "no-single-letter-name.grit")
const fixture = (name: string) => join(import.meta.dir, "fixtures", name)

test("noSingleLetterName reports each one-letter binding once", async () => {
  const findings = await lintFixture(rule, fixture("invalid.ts"))
  const sorted = findings.toSorted((left, right) => left.line - right.line)
  const lines = [4, 5, 5, 8, 14, 18, 21, 24, 25, 26]
  expect(sorted).toEqual(lines.map((line) => ({ rule: "noSingleLetterName", line })))
})

test("noSingleLetterName ignores imports, type parameters, _, $ and longer names", async () => {
  expect(await lintFixture(rule, fixture("valid.ts"))).toEqual([])
})
