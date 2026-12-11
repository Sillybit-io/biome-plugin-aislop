// Repo-only check: runs every aislop rule on this package's own code and fails on any finding.
import { resolve } from "node:path"

type RdjsonDiagnostic = {
  message?: string
  location?: { path?: string; range?: { start?: { line?: number } } }
}

export type Verdict = { pass: boolean; lines: string[] }

const repo = resolve(import.meta.dir, "..", "..")
const biomeBin = resolve(repo, "node_modules/.bin/biome")
const biomeArgs = [
  "lint",
  "--only=plugin",
  "--reporter=rdjson",
  "--diagnostic-level=info",
  "--max-diagnostics=none",
  ".",
]

function describe(diagnostic: RdjsonDiagnostic): string {
  const path = diagnostic.location?.path ?? "unknown file"
  const line = diagnostic.location?.range?.start?.line ?? 0
  return `${path}:${line} ${diagnostic.message ?? "no message"}`
}

export function judgeReport(exit: number, stdout: string): Verdict {
  let report: unknown
  try {
    report = JSON.parse(stdout)
  } catch {
    return { pass: false, lines: [`Biome gave no readable rdjson report (exit ${exit}).`] }
  }
  const diagnostics = (report as { diagnostics?: unknown } | null)?.diagnostics
  if (!Array.isArray(diagnostics)) {
    return { pass: false, lines: [`Biome's report has no diagnostics array (exit ${exit}).`] }
  }
  const lines = (diagnostics as RdjsonDiagnostic[]).map(describe)
  if (exit !== 0) lines.push(`Biome exited ${exit}.`)
  return { pass: exit === 0 && diagnostics.length === 0, lines }
}

function main(): number {
  const run = Bun.spawnSync([biomeBin, ...biomeArgs], { cwd: repo })
  const verdict = judgeReport(run.exitCode, run.stdout.toString())
  for (const line of verdict.lines) console.log(line)
  const stderr = run.stderr.toString().trim()
  if (!verdict.pass && stderr !== "") console.error(stderr)
  if (verdict.pass) console.log("aislop: no findings in the package's own code.")
  return verdict.pass ? 0 : 1
}

if (import.meta.main) process.exit(main())
