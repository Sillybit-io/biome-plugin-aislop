import { expect, test } from "bun:test"
import { copyFile, mkdtemp, rm, writeFile } from "node:fs/promises"
import { tmpdir } from "node:os"
import { join, resolve } from "node:path"
import { lintFixture } from "../../src/rule-test/lint-fixture.ts"

const rule = join(import.meta.dir, "no-boolean-wrapped-assertion.grit")
const fixture = (name: string) => join(import.meta.dir, "fixtures", name)
const biomeBin = resolve(import.meta.dir, "../../node_modules/.bin/biome")

type BiomeDiagnostic = {
  code?: { value?: string }
  location?: { range?: { start?: { line?: number } } }
}

/** Lints a fixture with Biome's useExpectToContain alone, no plugin loaded, and returns the lines. */
async function linesFromUseExpectToContain(path: string): Promise<number[]> {
  const dir = await mkdtemp(join(tmpdir(), "aislop-biome-rule-"))
  try {
    await copyFile(path, join(dir, "fixture.ts"))
    const rules = { preset: "none", nursery: { useExpectToContain: "error" } }
    await writeFile(join(dir, "biome.json"), JSON.stringify({ root: true, linter: { rules } }))
    const args = ["lint", "--reporter=rdjson", "--max-diagnostics=none", "fixture.ts"]
    const proc = Bun.spawn([biomeBin, ...args], { cwd: dir, stdout: "pipe", stderr: "pipe" })
    const report: { diagnostics?: BiomeDiagnostic[] } = JSON.parse(
      await new Response(proc.stdout).text(),
    )
    await proc.exited
    return (report.diagnostics ?? [])
      .filter((diagnostic) => diagnostic.code?.value === "lint/nursery/useExpectToContain")
      .map((diagnostic) => diagnostic.location?.range?.start?.line ?? 0)
  } finally {
    await rm(dir, { recursive: true, force: true })
  }
}

test("noBooleanWrappedAssertion reports each wrapped startsWith, endsWith and has once", async () => {
  const findings = await lintFixture(rule, fixture("invalid.ts"))
  const sorted = findings.toSorted((left, right) => left.line - right.line)
  const lines = [8, 9, 10, 11, 12, 13, 14, 15]
  expect(sorted).toEqual(lines.map((line) => ({ rule: "noBooleanWrappedAssertion", line })))
})

test("noBooleanWrappedAssertion ignores includes, some, every and a plain boolean", async () => {
  expect(await lintFixture(rule, fixture("valid.ts"))).toEqual([])
})

test("Biome's useExpectToContain alone reports the wrapped includes line", async () => {
  expect(await linesFromUseExpectToContain(fixture("valid.ts"))).toEqual([8])
})
