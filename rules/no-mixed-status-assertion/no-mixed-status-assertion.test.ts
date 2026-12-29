import { expect, test } from "bun:test"
import { join } from "node:path"
import { lintFixture } from "../../src/rule-test/lint-fixture.ts"
import { expectReadyInText, expectReadyStatus } from "./fixtures/mixed-context.ts"

const rule = join(import.meta.dir, "no-mixed-status-assertion.ts")

async function reportedLines(name: string): Promise<number[]> {
  const findings = await lintFixture(rule, join(import.meta.dir, "fixtures", name))
  expect(findings.filter((finding) => finding.rule !== "noMixedStatusAssertion")).toEqual([])
  return findings.map((finding) => finding.line).toSorted((left, right) => left - right)
}

test("noMixedStatusAssertion reports each mixed search once, for a bare and a member status", async () => {
  expect(await reportedLines("invalid.ts")).toEqual([8, 9, 10, 11, 12, 20, 30, 31, 32, 33, 34])
})

test("a mixed search accepts a wrong status that a direct comparison rejects", async () => {
  const context = { note: "not ready yet" }
  expect(() => expectReadyInText("idle", context)).not.toThrow()
  expect(() => expectReadyStatus("idle", context)).toThrow("not ready yet")
  expect(await reportedLines("mixed-context.ts")).toEqual([4])
})

test("noMixedStatusAssertion ignores a missing part, other needles, tags, negation, other fields and lists", async () => {
  expect(await reportedLines("valid.ts")).toEqual([])
})

test("noMixedStatusAssertion still reports a test of the rendered text itself", async () => {
  expect(await reportedLines("known-false-positive.ts")).toEqual([6])
})
