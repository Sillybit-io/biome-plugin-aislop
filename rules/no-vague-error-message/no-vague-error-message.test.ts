import { expect, test } from "bun:test"
import { join } from "node:path"
import { lintFixture } from "../../src/rule-test/lint-fixture.ts"

const rule = join(import.meta.dir, "no-vague-error-message.grit")
const fixture = (name: string) => join(import.meta.dir, "fixtures", name)

test("noVagueErrorMessage reports each vague thrown or rejected error once", async () => {
  const findings = await lintFixture(rule, fixture("invalid.ts"))
  const sorted = findings.toSorted((left, right) => left.line - right.line)
  const lines = [2, 5, 8, 11, 14, 17, 20, 23, 26, 29, 32, 35, 39]
  expect(sorted).toEqual(lines.map((line) => ({ rule: "noVagueErrorMessage", line })))
})

test("noVagueErrorMessage ignores templates, specific messages and non-error classes", async () => {
  expect(await lintFixture(rule, fixture("valid.ts"))).toEqual([])
})
