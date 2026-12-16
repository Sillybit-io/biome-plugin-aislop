import { expect, test } from "bun:test"
import { join } from "node:path"
import { lintFixture } from "../../src/rule-test/lint-fixture.ts"

const rule = join(import.meta.dir, "no-filler-js-doc.ts")
const fixture = (name: string) => join(import.meta.dir, "fixtures", name)

test("noFillerJsDoc reports each filler JSDoc block once, at its line", async () => {
  const findings = await lintFixture(rule, fixture("invalid.ts"))
  const sorted = findings.toSorted((left, right) => left.line - right.line)
  const lines = [1, 6, 8, 10, 12, 14, 16, 18, 20, 25]
  expect(sorted).toEqual(lines.map((line) => ({ rule: "noFillerJsDoc", line })))
})

test("noFillerJsDoc ignores tags that add a unit, range, rule or case", async () => {
  expect(await lintFixture(rule, fixture("valid.ts"))).toEqual([])
})
