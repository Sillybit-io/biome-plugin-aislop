import { expect, test } from "bun:test"
import { join } from "node:path"
import { lintFixture } from "../../src/rule-test/lint-fixture.ts"

const rule = join(import.meta.dir, "no-length-above-zero-assertion.grit")
const fixture = (name: string) => join(import.meta.dir, "fixtures", name)

test("noLengthAboveZeroAssertion reports both matchers once, with and without a message", async () => {
  const findings = await lintFixture(rule, fixture("invalid.ts"))
  const sorted = findings.toSorted((left, right) => left.line - right.line)
  const lines = [7, 8, 9, 10, 11]
  expect(sorted).toEqual(lines.map((line) => ({ rule: "noLengthAboveZeroAssertion", line })))
})

test("noLengthAboveZeroAssertion ignores any other number, toHaveLength and item checks", async () => {
  expect(await lintFixture(rule, fixture("valid.ts"))).toEqual([])
})

test("noLengthAboveZeroAssertion still reports a search whose count nobody can know ahead", async () => {
  expect(await lintFixture(rule, fixture("known-false-positive.ts"))).toEqual([
    { rule: "noLengthAboveZeroAssertion", line: 7 },
  ])
})
