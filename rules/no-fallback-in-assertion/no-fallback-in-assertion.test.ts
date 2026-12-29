import { expect, test } from "bun:test"
import { join } from "node:path"
import { lintFixture, lintFixtureSpans } from "../../src/rule-test/lint-fixture.ts"

const rule = join(import.meta.dir, "no-fallback-in-assertion.ts")
const fixture = (name: string) => join(import.meta.dir, "fixtures", name)

test("noFallbackInAssertion reports each fallback inside an assertion once, at its line", async () => {
  const findings = await lintFixture(rule, fixture("invalid.ts"))
  const sorted = findings.toSorted((left, right) => left.line - right.line)
  const lines = [9, 10, 11, 12, 13, 14, 15]
  expect(sorted).toEqual(lines.map((line) => ({ rule: "noFallbackInAssertion", line })))
})

test("noFallbackInAssertion ignores fallbacks in setup, helpers and callbacks", async () => {
  expect(await lintFixture(rule, fixture("valid.ts"))).toEqual([])
})

test("noFallbackInAssertion ignores a choice between two literals that a fixed case makes", async () => {
  expect(await lintFixture(rule, fixture("fixed-cases.ts"))).toEqual([])
})

test("noFallbackInAssertion reports a choice that no literal case slot is proven to make", async () => {
  const findings = await lintFixture(rule, fixture("unproven-cases.ts"))
  const sorted = findings.toSorted((left, right) => left.line - right.line)
  const lines = [
    17, 19, 21, 22, 23, 24, 25, 26, 27, 30, 32, 34, 35, 39, 41, 52, 56, 59, 62, 65, 71, 75, 78, 80,
    87, 90, 96, 97, 98, 99, 106, 107, 108, 109, 110,
  ]
  expect(sorted).toEqual(lines.map((line) => ({ rule: "noFallbackInAssertion", line })))
})

test("noFallbackInAssertion reports the first fallback of each nested or chained assertion, again only after another one", async () => {
  const findings = await lintFixture(rule, fixture("chained.ts"))
  const sorted = findings.toSorted((left, right) => left.line - right.line)
  const lines = [
    8, 8, 9, 10, 11, 12, 13, 14, 15, 16, 17, 21, 26, 27, 28, 28, 28, 29, 29, 29, 30, 30, 30, 31, 31,
  ]
  expect(sorted).toEqual(lines.map((line) => ({ rule: "noFallbackInAssertion", line })))
})

test("noFallbackInAssertion marks the trailing comma after a fallback that is the only item of its list", async () => {
  const spans = await lintFixtureSpans(rule, fixture("trailing-comma.ts"))
  const withComma = ["7:3-7:14", "9:16-9:28", "10:16-10:33", "11:8-11:19", "12:22-12:33"]
  const alone = ["14:16-14:26", "15:17-15:27", "16:23-16:33", "17:28-17:38", "18:22-18:32"]
  expect(spans.toSorted()).toEqual(
    [...withComma, "13:23-13:34", ...alone, "19:35-19:45"].toSorted(),
  )
})

test("noFallbackInAssertion honors a biome-ignore comment above the assertion", async () => {
  expect(await lintFixture(rule, fixture("suppressed.ts"))).toEqual([
    { rule: "noFallbackInAssertion", line: 7 },
  ])
})
