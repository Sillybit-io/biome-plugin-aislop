import { describe, expect, test } from "bun:test"
import { join } from "node:path"
import { lintFixture } from "./lint-fixture.ts"

const fixtures = join(import.meta.dir, "fixtures")
const probe = join(fixtures, "probe.grit")

describe("lintFixture", () => {
  test("returns every plugin finding with its rule name and line", async () => {
    const findings = await lintFixture(probe, join(fixtures, "debugger.js"))
    expect(findings).toHaveLength(25)
    expect(findings.every((finding) => finding.rule === "probe")).toBe(true)
    expect(findings.map((finding) => finding.line).sort((left, right) => left - right)).toEqual(
      Array.from({ length: 25 }, (_, index) => index + 2),
    )
  })

  test("lints a fixture under the file name it is given", async () => {
    const pathProbe = join(fixtures, "probe-path.ts")
    const fixture = join(fixtures, "debugger.js")
    const asTest = await lintFixture(pathProbe, fixture, "sample.test.js")
    expect(asTest.map((finding) => finding.rule)).toEqual(["probe-path"])
    expect(await lintFixture(pathProbe, fixture)).toEqual([])
  })

  test("throws Biome's parse failure instead of returning no findings", async () => {
    await expect(lintFixture(probe, join(fixtures, "syntax-error.js"))).rejects.toThrow(
      /parse diagnostic/,
    )
  })

  test("throws when Biome cannot load the plugin", async () => {
    const missing = join(fixtures, "missing.grit")
    await expect(lintFixture(missing, join(fixtures, "debugger.js"))).rejects.toThrow(
      /no rdjson report/,
    )
  })
})
