import { expect, test } from "bun:test"
import { join } from "node:path"
import { lintFixture } from "../../src/rule-test/lint-fixture.ts"

const rule = join(import.meta.dir, "no-process-env-write.grit")
const fixture = (name: string) => join(import.meta.dir, "fixtures", name)

test("noProcessEnvWrite reports each runtime write to process.env once", async () => {
  const findings = await lintFixture(rule, fixture("invalid.ts"))
  const sorted = findings.toSorted((left, right) => left.line - right.line)
  const lines = [5, 6, 7, 8, 9, 10, 11, 12, 14, 17]
  expect(sorted).toEqual(lines.map((line) => ({ rule: "noProcessEnvWrite", line })))
})

test("noProcessEnvWrite ignores reads, copies, other env objects and test hooks", async () => {
  expect(await lintFixture(rule, fixture("valid.ts"))).toEqual([])
})
