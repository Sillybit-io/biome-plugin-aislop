import { expect, test } from "bun:test"
import { join } from "node:path"
import { lintFixture } from "../../src/rule-test/lint-fixture.ts"

const rule = join(import.meta.dir, "no-swallowed-rejection.ts")
const fixture = (name: string) => join(import.meta.dir, "fixtures", name)

test("noSwallowedRejection reports each empty value a catch callback returns, once", async () => {
  const findings = await lintFixture(rule, fixture("invalid.ts"))
  const sorted = findings.toSorted((left, right) => left.line - right.line)
  const lines = [5, 6, 7, 8, 9, 10, 11, 12, 13, 14, 15, 16, 17, 18, 19, 20, 21, 22, 23]
  expect(sorted).toEqual(lines.map((line) => ({ rule: "noSwallowedRejection", line })))
})

test("noSwallowedRejection ignores an empty block, a named value, a call, a tagged template, a dynamic method and a real value, grouped or not", async () => {
  expect(await lintFixture(rule, fixture("valid.ts"))).toEqual([])
})

test("noSwallowedRejection still reports a read whose missing answer the next line checks", async () => {
  expect(await lintFixture(rule, fixture("known-false-positive.ts"))).toEqual([
    { rule: "noSwallowedRejection", line: 4 },
  ])
})

test("noSwallowedRejection ignores an observer when the original is returned or its rejection is asserted next", async () => {
  expect(await lintFixture(rule, fixture("observed.ts"))).toEqual([])
})

test("noSwallowedRejection reports each catch once when nothing proves the original is observed", async () => {
  const findings = await lintFixture(rule, fixture("unobserved.ts"))
  const sorted = findings.toSorted((left, right) => left.line - right.line)
  const lines = [
    11, 19, 27, 35, 42, 48, 53, 59, 65, 75, 82, 89, 90, 95, 102, 108, 115, 121, 128, 134, 142, 148,
    155, 161, 167, 174, 180, 186, 192, 199,
  ]
  expect(sorted).toEqual(lines.map((line) => ({ rule: "noSwallowedRejection", line })))
})

test("noSwallowedRejection honors a biome-ignore comment above either kind of catch", async () => {
  expect(await lintFixture(rule, fixture("suppressed.ts"))).toEqual([
    { rule: "noSwallowedRejection", line: 9 },
  ])
})
