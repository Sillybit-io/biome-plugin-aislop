import { expect, test } from "bun:test"
import { join } from "node:path"
import { lintFixture } from "../../src/rule-test/lint-fixture.ts"

const rule = join(import.meta.dir, "no-silent-catch.ts")
const fixture = (name: string) => join(import.meta.dir, "fixtures", name)

test("noSilentCatch reports each catch that logs and drops the error, at its line", async () => {
  const findings = await lintFixture(rule, fixture("invalid.ts"))
  const sorted = findings.toSorted((left, right) => left.line - right.line)
  expect(sorted).toEqual([8, 16, 24, 34].map((line) => ({ rule: "noSilentCatch", line })))
})

test("noSilentCatch ignores rethrows, logged errors, exits, quiet logs, grouped or bracket logs, _ bindings and empty bodies", async () => {
  expect(await lintFixture(rule, fixture("valid.ts"))).toEqual([])
})

test("noSilentCatch still reports the deliberate fallback its guards cannot tell apart", async () => {
  expect(await lintFixture(rule, fixture("known-false-positive.ts"))).toEqual([
    { rule: "noSilentCatch", line: 6 },
  ])
})
