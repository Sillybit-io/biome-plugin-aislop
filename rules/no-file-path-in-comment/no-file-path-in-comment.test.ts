import { expect, test } from "bun:test"
import { join } from "node:path"
import { lintFixture } from "../../src/rule-test/lint-fixture.ts"

const rule = join(import.meta.dir, "no-file-path-in-comment.ts")
const fixture = (name: string) => join(import.meta.dir, "fixtures", name)

test("noFilePathInComment reports each comment that names a source file once, at its line", async () => {
  const findings = await lintFixture(rule, fixture("invalid.ts"))
  const sorted = findings.toSorted((left, right) => left.line - right.line)
  const lines = [1, 3, 5, 7, 9, 14, 16, 17, 19, 21]
  expect(sorted).toEqual(lines.map((line) => ({ rule: "noFilePathInComment", line })))
})

test("noFilePathInComment ignores links, URLs, packages, directives, examples, globs and quoted names", async () => {
  expect(await lintFixture(rule, fixture("valid.ts"))).toEqual([])
})
