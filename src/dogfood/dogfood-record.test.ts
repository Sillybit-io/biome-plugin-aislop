// Checks the dogfood record: complete counts, and nothing copied from the project it ran on.
import { expect, test } from "bun:test"
import { readFileSync } from "node:fs"
import { join } from "node:path"

const repo = join(import.meta.dir, "..", "..")
const record = readFileSync(join(repo, "docs/dogfood/first-run.md"), "utf8")
const manifest: { plugins: { rules: Record<string, string>[] } } = JSON.parse(
  readFileSync(join(repo, "biome-manifest.json"), "utf8"),
)
const declared = manifest.plugins.rules.flatMap((group) => Object.keys(group))

function tableAfter(heading: string): string[][] {
  const section = record.split(`## ${heading}\n`)[1]?.split("\n## ")[0] ?? ""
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
  const sum = (rows: string[][], column: number) =>
    rows.reduce((total, row) => total + count(row[column]), 0)
  expect(sum(tableAfter("Verdicts"), 1)).toBe(sum(tableAfter("Runs"), 2))
  expect(sum(tableAfter("Verdicts"), 2)).toBe(sum(tableAfter("Runs"), 3))
})

test("the record holds no file path, code or commit text", () => {
  expect(record).not.toContain("```")
  expect(record).not.toMatch(/\b[\w-]+\/[\w./-]*\.(?:[cm]?[jt]sx?|json|jsonc|md|ya?ml)\b/)
  expect(record).not.toMatch(/\b(?:apps|packages|scripts|src)\//)
  expect(record).not.toMatch(/\b[0-9a-f]{7,40}\b/)
  expect(record).not.toMatch(/^(?:feat|fix|chore|docs|refactor|test|ci|perf|build)(?:\(.+\))?!?:/m)
})
