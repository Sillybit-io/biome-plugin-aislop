import { expect, test } from "bun:test"
import { join } from "node:path"
import { lintFixture } from "../../src/rule-test/lint-fixture.ts"

const rule = join(import.meta.dir, "no-elided-code.ts")
const fixture = (name: string) => join(import.meta.dir, "fixtures", name)

test("noElidedCode reports each marked comment once, at its line", async () => {
  const findings = await lintFixture(rule, fixture("invalid.ts"))
  const sorted = findings.toSorted((left, right) => left.line - right.line)
  expect(sorted).toEqual(
    [2, 4, 5, 6, 11, 13, 15, 17].map((line) => ({ rule: "noElidedCode", line })),
  )
})

test("noElidedCode ignores its known false positives", async () => {
  expect(await lintFixture(rule, fixture("valid.ts"))).toEqual([])
})
