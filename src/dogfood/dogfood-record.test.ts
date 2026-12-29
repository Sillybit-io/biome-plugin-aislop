import { describe, expect, test } from "bun:test"
import { readFileSync } from "node:fs"
import { join } from "node:path"

const repo = join(import.meta.dir, "..", "..")
const readRecord = (name: string) => readFileSync(join(repo, "docs/dogfood", name), "utf8")
const record = readRecord("first-run.md")
const secondRecord = readRecord("second-run.md")
const manifest: { plugins: { rules: Record<string, string>[] } } = JSON.parse(
  readFileSync(join(repo, "biome-manifest.json"), "utf8"),
)
const declared = manifest.plugins.rules.flatMap((group) => Object.keys(group))

function tableAfter(heading: string, text = record): string[][] {
  const section = text.split(`## ${heading}\n`)[1]?.split("\n## ")[0] ?? ""
  return section
    .split("\n")
    .filter((line) => line.startsWith("| ") && !line.startsWith("| ---"))
    .slice(1)
    .map((line) =>
      line
        .slice(1, -1)
        .split("|")
        .map((cell) => cell.trim()),
    )
}

const count = (cell: string | undefined) => {
  expect(cell).toMatch(/^\d+$/)
  return Number(cell)
}

const sum = (rows: string[][], column: number) =>
  rows.reduce((total, row) => total + count(row[column]), 0)

test("the record names its run date and Biome version", () => {
  expect(record).toMatch(/^- Run date: \d{4}-\d{2}-\d{2}$/m)
  expect(record).toMatch(/^- Biome version: \d+\.\d+\.\d+$/m)
})

test("the runs table lists 10 runs with consistent counts", () => {
  const runs = tableAfter("Runs")
  expect(runs.map((row) => row[0])).toEqual(["1", "2", "3", "4", "5", "6", "7", "8", "9", "10"])
  for (const [, files, findings, onChanged] of runs) {
    count(files)
    expect(count(onChanged)).toBeLessThanOrEqual(count(findings))
  }
})

test("the verdict table has one row per rule it ran, and true plus false equals findings", () => {
  const rows = tableAfter("Verdicts")
  const names = rows.map((row) => row[0] ?? "")
  expect(rows.length).toBe(11)
  expect(new Set(names).size).toBe(names.length)
  expect(names.filter((name) => !declared.includes(name))).toEqual([])
  for (const [, findings, onChanged, truths, falses, reason] of rows) {
    expect(count(truths) + count(falses)).toBe(count(findings))
    expect(count(onChanged)).toBeLessThanOrEqual(count(findings))
    expect(Boolean(reason)).toBe(count(falses) > 0)
  }
})

test("the verdict totals match the runs table", () => {
  expect(sum(tableAfter("Verdicts"), 1)).toBe(sum(tableAfter("Runs"), 2))
  expect(sum(tableAfter("Verdicts"), 2)).toBe(sum(tableAfter("Runs"), 3))
})

describe("the second record", () => {
  const rows = tableAfter("Verdicts", secondRecord)

  test("names its run date and Biome version", () => {
    expect(secondRecord).toMatch(/^- Run date: 2026-12-15$/m)
    expect(secondRecord).toMatch(/^- Biome version: 2\.6\.10$/m)
  })

  test("has one row for each of the 32 declared rules it ran", () => {
    const names = rows.map((row) => row[0] ?? "")
    expect(rows.length).toBe(32)
    expect(new Set(names).size).toBe(32)
    expect(names.filter((name) => !declared.includes(name))).toEqual([])
  })

  test("judges at most its findings, and true plus false equals judged", () => {
    expect(rows.length).toBe(32)
    for (const [, findings, onAdded, judged, truths, falses, reason] of rows) {
      expect(count(onAdded)).toBeLessThanOrEqual(count(findings))
      expect(count(judged)).toBeLessThanOrEqual(count(findings))
      expect(count(truths) + count(falses)).toBe(count(judged))
      expect(Boolean(reason)).toBe(count(falses) > 0)
    }
  })

  test("totals 428 findings and 110 on added lines", () => {
    expect(sum(rows, 1)).toBe(428)
    expect(sum(rows, 2)).toBe(110)
  })
})

test.each([
  ["first-run.md", record],
  ["second-run.md", secondRecord],
])("%s holds no file path, code or commit text", (_name, text) => {
  expect(text).not.toContain("```")
  expect(text).not.toMatch(/\b[\w-]+\/[\w./-]*\.(?:[cm]?[jt]sx?|json|jsonc|md|ya?ml)\b/)
  expect(text).not.toMatch(/\b(?:apps|packages|scripts|src)\//)
  expect(text).not.toMatch(/\b[0-9a-f]{7,40}\b/)
  expect(text).not.toMatch(/^(?:feat|fix|chore|docs|refactor|test|ci|perf|build)(?:\(.+\))?!?:/m)
  expect(text).not.toMatch(/#\d+|pull request \d+/i)
})
