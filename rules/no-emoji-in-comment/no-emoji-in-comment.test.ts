import { expect, test } from "bun:test"
import { join } from "node:path"
import { lintFixture } from "../../src/rule-test/lint-fixture.ts"

const rule = join(import.meta.dir, "no-emoji-in-comment.ts")
const fixture = (name: string) => join(import.meta.dir, "fixtures", name)

test("noEmojiInComment reports each marked comment once, at its line", async () => {
  const findings = await lintFixture(rule, fixture("invalid.ts"))
  const sorted = findings.toSorted((left, right) => left.line - right.line)
  expect(sorted).toEqual([1, 3, 6, 8, 12].map((line) => ({ rule: "noEmojiInComment", line })))
})

test("noEmojiInComment ignores its known false positives", async () => {
  expect(await lintFixture(rule, fixture("valid.ts"))).toEqual([])
})
