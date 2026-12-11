import { expect, test } from "bun:test"
import { join } from "node:path"
import { lintFixture } from "../../src/rule-test/lint-fixture.ts"

const rule = join(import.meta.dir, "no-placeholder-value.grit")
const fixture = (name: string) => join(import.meta.dir, "fixtures", name)

test("noPlaceholderValue reports each marked line once", async () => {
  const findings = await lintFixture(rule, fixture("invalid.ts"))
  const sorted = findings.toSorted((a, b) => a.line - b.line)
  expect(sorted).toEqual(
    [1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12, 13, 14].map((line) => ({
      rule: "noPlaceholderValue",
      line,
    })),
  )
})

test("noPlaceholderValue ignores its known false positives", async () => {
  expect(await lintFixture(rule, fixture("valid.ts"))).toEqual([])
})
