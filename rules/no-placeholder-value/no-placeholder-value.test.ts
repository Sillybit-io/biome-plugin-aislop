import { expect, test } from "bun:test"
import { join } from "node:path"
import { lintFixture } from "../../src/rule-test/lint-fixture.ts"

const rule = join(import.meta.dir, "no-placeholder-value.ts")
const fixture = (name: string) => join(import.meta.dir, "fixtures", name)
const atLines = (lines: number[]) => lines.map((line) => ({ rule: "noPlaceholderValue", line }))

test("noPlaceholderValue reports each marked line once", async () => {
  const findings = await lintFixture(rule, fixture("invalid.ts"))
  const sorted = findings.toSorted((left, right) => left.line - right.line)
  expect(sorted).toEqual(atLines([1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12, 13, 14]))
})

test("noPlaceholderValue ignores its known false positives", async () => {
  expect(await lintFixture(rule, fixture("valid.ts"))).toEqual([])
})

test("noPlaceholderValue skips example-domain addresses only in a test file", async () => {
  const inTest = await lintFixture(rule, fixture("in-test-file.ts"), "sample.test.ts")
  expect(inTest).toEqual(atLines([3]))
  const findings = await lintFixture(rule, fixture("in-test-file.ts"))
  expect(findings.toSorted((left, right) => left.line - right.line)).toEqual(atLines([1, 2, 3]))
})
