import { expect, test } from "bun:test"
import { join } from "node:path"
import { lintFixture } from "../../src/rule-test/lint-fixture.ts"

const rule = join(import.meta.dir, "no-banner-comment.ts")
const fixture = (name: string) => join(import.meta.dir, "fixtures", name)

test("noBannerComment reports each marked comment once, at its line", async () => {
  const findings = await lintFixture(rule, fixture("invalid.ts"))
  const sorted = findings.toSorted((left, right) => left.line - right.line)
  expect(sorted).toEqual([1, 3, 5, 7, 9, 11].map((line) => ({ rule: "noBannerComment", line })))
})

test("noBannerComment ignores its known false positives", async () => {
  expect(await lintFixture(rule, fixture("valid.ts"))).toEqual([])
})
