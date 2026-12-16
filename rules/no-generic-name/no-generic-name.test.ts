import { expect, test } from "bun:test"
import { join } from "node:path"
import { lintFixture } from "../../src/rule-test/lint-fixture.ts"

const rule = join(import.meta.dir, "no-generic-name.grit")
const fixture = (name: string) => join(import.meta.dir, "fixtures", name)

test("noGenericName reports each numbered generic binding once", async () => {
  const findings = await lintFixture(rule, fixture("invalid.ts"))
  const sorted = findings.toSorted((left, right) => left.line - right.line)
  const lines = [2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12, 13, 14, 15, 16, 17, 18, 19, 20, 21, 24]
  expect(sorted).toEqual(lines.map((line) => ({ rule: "noGenericName", line })))
})

test("noGenericName ignores real names with digits, plain names and property keys", async () => {
  expect(await lintFixture(rule, fixture("valid.ts"))).toEqual([])
})
