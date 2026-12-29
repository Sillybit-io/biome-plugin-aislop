import { describe, expect, test } from "bun:test"
import { mkdtemp, rm } from "node:fs/promises"
import { tmpdir } from "node:os"
import { join } from "node:path"
import { lintFixture } from "../../src/rule-test/lint-fixture.ts"

const rule = join(import.meta.dir, "no-plan-id-in-comment.ts")
const fixture = (name: string) => join(import.meta.dir, "fixtures", name)

async function sortedFindings(path: string) {
  const findings = await lintFixture(rule, path)
  return findings.toSorted((left, right) => left.line - right.line)
}

const atLines = (lines: number[]) => lines.map((line) => ({ rule: "noPlanIdInComment", line }))

test("noPlanIdInComment reports each comment that cites a plan step id once, at its line", async () => {
  const lines = [1, 3, 5, 7, 9, 11, 16, 18, 20]
  expect(await sortedFindings(fixture("invalid.ts"))).toEqual(atLines(lines))
})

test("noPlanIdInComment ignores issue keys, names, quotes, examples and ids outside parentheses", async () => {
  expect(await lintFixture(rule, fixture("valid.ts"))).toEqual([])
})

test("noPlanIdInComment still reports a short label in parentheses that is not a plan id", async () => {
  expect(await lintFixture(rule, fixture("known-false-positive.ts"))).toEqual([
    { rule: "noPlanIdInComment", line: 1 },
    { rule: "noPlanIdInComment", line: 3 },
  ])
})

describe.each(["\n", "\r\n"])("noPlanIdInComment with %j line ends", (lineEnd) => {
  async function findingsIn(name: string) {
    const dir = await mkdtemp(join(tmpdir(), "aislop-line-ends-"))
    try {
      const text = await Bun.file(fixture(name)).text()
      const copy = join(dir, name)
      await Bun.write(copy, text.replaceAll("\n", lineEnd))
      return await sortedFindings(copy)
    } finally {
      await rm(dir, { recursive: true, force: true })
    }
  }

  test("reports a reference split over three lines once, at its first step id", async () => {
    expect(await findingsIn("split-at-end-of-file.ts")).toEqual(atLines([2]))
  })

  test("reports each split reference at its own line, and no comment twice", async () => {
    const lines = [2, 6, 11, 13, 16, 17, 19, 23, 24, 28, 30, 33]
    expect(await findingsIn("split-invalid.ts")).toEqual(atLines(lines))
  })

  test("reports nothing when a run is broken, unclosed, quoted, an example or cites no step", async () => {
    expect(await findingsIn("split-valid.ts")).toEqual([])
  })
})
