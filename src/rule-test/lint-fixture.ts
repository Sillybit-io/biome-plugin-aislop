import { copyFile, mkdtemp, rm, writeFile } from "node:fs/promises"
import { tmpdir } from "node:os"
import { basename, join, resolve } from "node:path"

export type Finding = { rule: string; line: number }

type Position = { line?: number; column?: number }

type RdjsonDiagnostic = {
  code?: { value?: string }
  location?: { range?: { start?: Position; end?: Position } }
  message?: string
}

const biomeBin = resolve(import.meta.dir, "../../node_modules/.bin/biome")
const rulePrefix = /^aislop\/([a-z0-9-]+):/i

function firstStderrLine(stderr: string): string {
  const lines = stderr.split("\n").map((line) => line.trim())
  return lines.find((line) => line !== "" && !line.includes("━")) ?? "no stderr output"
}

function toFinding(diagnostic: RdjsonDiagnostic): Finding {
  const message = diagnostic.message ?? ""
  const code = diagnostic.code?.value
  if (code !== "plugin") {
    throw new Error(`Biome reported a ${code ?? "unknown"} diagnostic: ${message}`)
  }
  const rule = rulePrefix.exec(message)?.[1]
  if (rule === undefined) {
    throw new Error(`Plugin message lacks the aislop/<rule>: prefix: ${message}`)
  }
  return { rule, line: diagnostic.location?.range?.start?.line ?? 0 }
}

/** Lints `fixture` copied as `name`, so a rule that reads the file path sees that name. */
export async function lintFixture(
  pluginPath: string,
  fixture: string,
  name = basename(fixture),
): Promise<Finding[]> {
  return (await runBiome(pluginPath, fixture, name)).map(toFinding)
}

/** The start and end of each finding, as `line:column-line:column` with the end left out. */
export async function lintFixtureSpans(pluginPath: string, fixture: string): Promise<string[]> {
  const diagnostics = await runBiome(pluginPath, fixture, basename(fixture))
  return diagnostics.map((diagnostic) => {
    const { line } = toFinding(diagnostic)
    const { start, end } = diagnostic.location?.range ?? {}
    return `${line}:${start?.column}-${end?.line}:${end?.column}`
  })
}

async function runBiome(
  pluginPath: string,
  fixture: string,
  name: string,
): Promise<RdjsonDiagnostic[]> {
  const dir = await mkdtemp(join(tmpdir(), "aislop-fixture-"))
  try {
    await copyFile(fixture, join(dir, name))
    const config = { root: true, plugins: [resolve(pluginPath)] }
    await writeFile(join(dir, "biome.json"), JSON.stringify(config))
    const args = ["lint", "--only=plugin", "--reporter=rdjson", "--max-diagnostics=none", name]
    const proc = Bun.spawn([biomeBin, ...args], { cwd: dir, stdout: "pipe", stderr: "pipe" })
    const [stdout, stderr, exit] = await Promise.all([
      new Response(proc.stdout).text(),
      new Response(proc.stderr).text(),
      proc.exited,
    ])
    if (exit !== 0 && exit !== 1) {
      throw new Error(`Biome exited ${exit}: ${firstStderrLine(stderr)}`)
    }
    let report: { diagnostics?: RdjsonDiagnostic[] }
    try {
      report = JSON.parse(stdout)
    } catch {
      throw new Error(`Biome gave no rdjson report (exit ${exit}): ${firstStderrLine(stderr)}`)
    }
    return report.diagnostics ?? []
  } finally {
    await rm(dir, { recursive: true, force: true })
  }
}
