import { describe, expect, test } from "bun:test"
import { join } from "node:path"
import { commentText } from "../../rules/shared/comments.ts"
import { lintFixture } from "./lint-fixture.ts"

const fixtures = join(import.meta.dir, "fixtures")
const probe = join(fixtures, "probe-comments.ts")

function lines(findings: { line: number }[]): number[] {
  return findings.map((finding) => finding.line).sort((left, right) => left - right)
}

describe("forEachComment through a JS rule", () => {
  test("reports leading, trailing and block comments once, never string literals", async () => {
    const findings = await lintFixture(probe, join(fixtures, "comments.js"))
    expect(findings.every((finding) => finding.rule === "probe")).toBe(true)
    expect(lines(findings)).toEqual([1, 2, 3])
  })

  test("reports nothing and throws nothing for a file without comments", async () => {
    expect(await lintFixture(probe, join(fixtures, "no-comments.js"))).toEqual([])
  })

  test("reaches multi-line comments and the comment before end of file", async () => {
    const findings = await lintFixture(probe, join(fixtures, "comments-edge.js"))
    expect(lines(findings)).toEqual([1, 6])
  })
})

describe("commentText", () => {
  test("strips line comment marks", () => {
    expect(commentText({ text: "// keep this " })).toBe("keep this")
    expect(commentText({ text: "/// triple" })).toBe("triple")
  })

  test("strips block and doc comment marks", () => {
    expect(commentText({ text: "/* one line */" })).toBe("one line")
    expect(commentText({ text: "/**\n * first\n * second\n */" })).toBe("first\nsecond")
  })
})
