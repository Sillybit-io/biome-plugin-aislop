import { expect, test } from "bun:test"
import { join } from "node:path"
import { lintFixture } from "../../src/rule-test/lint-fixture.ts"

const rule = join(import.meta.dir, "no-not-implemented-stub.grit")
const fixture = (name: string) => join(import.meta.dir, "fixtures", name)

test("noNotImplementedStub reports each marked line once", async () => {
  const findings = await lintFixture(rule, fixture("invalid.ts"))
  const sorted = findings.toSorted((left, right) => left.line - right.line)
  expect(sorted).toEqual([2, 6, 10, 15, 20].map((line) => ({ rule: "noNotImplementedStub", line })))
})

test("noNotImplementedStub ignores its known false positives", async () => {
  expect(await lintFixture(rule, fixture("valid.ts"))).toEqual([])
})
