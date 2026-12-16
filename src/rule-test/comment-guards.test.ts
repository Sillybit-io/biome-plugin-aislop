import { describe, expect, test } from "bun:test"
import { join } from "node:path"
import { withoutJsDocExamples, withoutQuotes } from "../../rules/shared/comments.ts"
import { type Finding, lintFixture } from "./lint-fixture.ts"

const fixtures = join(import.meta.dir, "fixtures")
const probe = join(fixtures, "probe-guards.ts")

async function linesOf(rule: string, fixture: string): Promise<number[]> {
  const findings: Finding[] = await lintFixture(probe, join(fixtures, fixture))
  return findings
    .filter((finding) => finding.rule === rule)
    .map((finding) => finding.line)
    .sort((left, right) => left - right)
}

describe("isContinuationLine through a JS rule", () => {
  test("is true only for a // line under another // line", async () => {
    expect(await linesOf("probe-continuation", "continuation.js")).toEqual([2, 3])
  })
})

describe("withoutQuotes", () => {
  test("hides quoted text from a JS rule, but not apostrophes", async () => {
    expect(await linesOf("probe-unquoted", "quotes.js")).toEqual([1, 13, 15])
  })

  test("keeps the quote marks and drops what is inside", () => {
    expect(withoutQuotes(`a "b" “c” 'd' ‘e’ \`f\` g`)).toBe(`a "" “” '' ‘’ \`\` g`)
    expect(withoutQuotes("don't say 'it's done' now")).toBe("don't say '' now")
    expect(withoutQuotes('an "open quote')).toBe('an "open quote')
  })
})

describe("withoutJsDocExamples", () => {
  test("hides example sections and fences from a JS rule", async () => {
    expect(await linesOf("probe-doc", "jsdoc-examples.js")).toEqual([1, 18, 25])
  })

  test("drops an example up to the next block tag and a fence up to its close", () => {
    const text = "intro\n@example\nrun()\n@returns value\n```ts\ncode\n```\nouter"
    expect(withoutJsDocExamples(text)).toBe("intro\n@returns value\nouter")
  })
})
