// Checks that the repo's Biome config loads every manifest rule and that the slop script fails on any finding.
import { expect, test } from "bun:test"
import { readFileSync } from "node:fs"
import { join } from "node:path"
import { judgeReport } from "./self-lint.ts"

const repo = join(import.meta.dir, "..", "..")
const readJson = (path: string): unknown => JSON.parse(readFileSync(join(repo, path), "utf8"))

const manifest = readJson("biome-manifest.json") as {
  plugins: { rules: Record<string, string>[] }
}
const rulePaths = Object.fromEntries(
  manifest.plugins.rules.flatMap((group) => Object.entries(group)),
) as Record<string, string>
const biome = readJson("biome.json") as { plugins?: unknown[] }
const scripts = (readJson("package.json") as { scripts: Record<string, string> }).scripts

const info = {
  code: { value: "plugin" },
  location: { path: "src/a.ts", range: { start: { line: 3, column: 1 } } },
  message: "aislop/noStepComment: this comment numbers a step.",
  severity: "INFO",
}
const empty = JSON.stringify({ diagnostics: [] })

test("biome.json loads every manifest rule by its manifest path, and nothing else", () => {
  const loaded = biome.plugins ?? []
  const missing = Object.keys(rulePaths).filter((rule) => !loaded.includes(rulePaths[rule]))
  expect(missing).toEqual([])
  const extra = loaded.filter((path) => !Object.values(rulePaths).includes(path as string))
  expect(extra).toEqual([])
  expect(loaded.length).toBe(Object.keys(rulePaths).length)
})

test("the slop script runs self-lint, and check runs it right after lint", () => {
  expect(scripts.slop).toBe("bun src/repo/self-lint.ts")
  const steps = scripts.check?.split(" && ") ?? []
  expect(steps.indexOf("bun run slop")).toBe(steps.indexOf("bun run lint") + 1)
  expect(steps).toContain("bun run lint")
})

test("an empty report with exit 0 passes", () => {
  expect(judgeReport(0, empty)).toEqual({ pass: true, lines: [] })
})

test("an information finding fails and is printed", () => {
  const verdict = judgeReport(0, JSON.stringify({ diagnostics: [info] }))
  expect(verdict.pass).toBe(false)
  expect(verdict.lines).toEqual(["src/a.ts:3 aislop/noStepComment: this comment numbers a step."])
})

test.each([1, 2])("exit %d fails even with an empty report", (exit) => {
  const verdict = judgeReport(exit, empty)
  expect(verdict.pass).toBe(false)
  expect(verdict.lines).toEqual([`Biome exited ${exit}.`])
})

test.each(["", "not json", "null", JSON.stringify({ source: "Biome" })])(
  "unreadable output %p fails",
  (stdout) => {
    expect(judgeReport(0, stdout).pass).toBe(false)
  },
)
