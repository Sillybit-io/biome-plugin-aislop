import { expect, test } from "bun:test"
import { join } from "node:path"
import { lintFixture } from "../../src/rule-test/lint-fixture.ts"

const rule = join(import.meta.dir, "no-hand-rolled-env-parser.ts")
const fixture = (name: string) => join(import.meta.dir, "fixtures", name)

test("noHandRolledEnvParser reports each .env read that is split into lines and stored", async () => {
  const findings = await lintFixture(rule, fixture("invalid.ts"))
  const sorted = findings.toSorted((left, right) => left.line - right.line)
  const lines = [7, 16, 25, 30, 37, 47]
  expect(sorted).toEqual(lines.map((line) => ({ rule: "noHandRolledEnvParser", line })))
})

test("noHandRolledEnvParser ignores other files, .env templates and .env reads that parse nothing", async () => {
  expect(await lintFixture(rule, fixture("valid.ts"))).toEqual([])
})
