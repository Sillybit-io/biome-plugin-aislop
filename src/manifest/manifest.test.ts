import { afterAll, beforeAll, expect, test } from "bun:test"
import { existsSync, readdirSync, readFileSync } from "node:fs"
import { copyFile, mkdir, mkdtemp, rm, symlink, writeFile } from "node:fs/promises"
import { tmpdir } from "node:os"
import { basename, join, resolve } from "node:path"

type Manifest = {
  version: number
  plugins: { rules: Record<string, string>[]; presets: Record<string, string[]> }
}

const repo = resolve(import.meta.dir, "../..")
const biomeBin = join(repo, "node_modules/.bin/biome")
const manifest: Manifest = JSON.parse(readFileSync(join(repo, "biome-manifest.json"), "utf8"))
const ruleEntries = manifest.plugins.rules.flatMap((group) => Object.entries(group))
const declared = ruleEntries.map(([name]) => name)

const camelCase = (folder: string) =>
  folder.replace(/-([a-z])/g, (_match, letter: string) => letter.toUpperCase())

const ruleFolders = readdirSync(join(repo, "rules"), { withFileTypes: true })
  .filter((entry) => entry.isDirectory() && entry.name !== "shared")
  .map((entry) => entry.name)

test("the manifest declares every rule folder once, by its camelCase name", () => {
  expect(manifest.version).toBe(1)
  expect(declared.length).toBe(new Set(declared).size)
  expect(declared.toSorted()).toEqual(ruleFolders.map(camelCase).toSorted())
})

test("every manifest path exists and has a test beside it", () => {
  const missing = ruleEntries
    .map(([, path]) => path)
    .filter((path) => !existsSync(join(repo, path)))
  expect(missing).toEqual([])
  const untested = ruleEntries
    .map(([, path]) => path.replace(/\.(ts|grit)$/, ".test.ts"))
    .filter((path) => !existsSync(join(repo, path)))
  expect(untested).toEqual([])
})

test("the presets name only declared rules, with strict holding them all", () => {
  for (const names of Object.values(manifest.plugins.presets)) {
    expect(names.filter((name) => !declared.includes(name))).toEqual([])
  }
  expect(manifest.plugins.presets.strict?.toSorted()).toEqual(declared.toSorted())
})

test("strict holds 41 distinct rules and recommended holds its 19 agreed rules", () => {
  expect(manifest.plugins.presets.strict).toHaveLength(41)
  expect(new Set(manifest.plugins.presets.strict).size).toBe(41)
  expect(manifest.plugins.presets.recommended?.toSorted()).toEqual([
    "noAiAttribution",
    "noAssistantLeftover",
    "noBooleanWrappedAssertion",
    "noCatchReportsSuccess",
    "noChangeNarration",
    "noConstantAlias",
    "noDatedHistoryComment",
    "noElidedCode",
    "noFallbackInAssertion",
    "noFilePathInComment",
    "noFillerJsDoc",
    "noGenericName",
    "noNotImplementedStub",
    "noPlaceholderValue",
    "noProcessEnvWrite",
    "noStepComment",
    "noTautologicalAssertion",
    "noVagueErrorMessage",
    "noValueHistoryInComment",
  ])
})

let project = ""

beforeAll(async () => {
  project = await mkdtemp(join(tmpdir(), "aislop-manifest-"))
  await mkdir(join(project, "node_modules"))
  await symlink(repo, join(project, "node_modules/biome-plugin-aislop"))
})

afterAll(async () => {
  await rm(project, { recursive: true, force: true })
})

type PluginEntry = string | { path: string; includes: string[] }

const lintWithPreset = (preset: string, fixture: string) =>
  lintWithPlugins([`biome-plugin-aislop/presets/${preset}`], fixture)

async function lintWithPlugins(plugins: PluginEntry[], fixture: string, name?: string) {
  return (await findingsWithPlugins(plugins, fixture, name)).map((finding) => finding.rule)
}

type Diagnostic = {
  code?: { value?: string }
  location?: { range?: { start?: { line?: number } } }
  message?: string
  severity?: string
}

function toFinding({ code, location, message = "", severity }: Diagnostic) {
  const rule = /^aislop\/([A-Za-z]+):/.exec(message)?.[1]
  if (code?.value !== "plugin" || rule === undefined) {
    throw new Error(`Biome reported something other than a rule finding: ${message}`)
  }
  return { rule, line: location?.range?.start?.line, severity }
}

/** Returns every finding, repeats included, in line order. */
async function findingsWithPlugins(
  plugins: PluginEntry[],
  fixture: string,
  name = basename(fixture),
) {
  const config = { root: true, plugins }
  await writeFile(join(project, "biome.json"), JSON.stringify(config))
  await copyFile(join(import.meta.dir, "fixtures", fixture), join(project, name))
  const args = ["lint", "--only=plugin", "--reporter=rdjson", "--max-diagnostics=none", name]
  const proc = Bun.spawn([biomeBin, ...args], { cwd: project, stdout: "pipe", stderr: "pipe" })
  const [stdout, stderr] = await Promise.all([
    new Response(proc.stdout).text(),
    new Response(proc.stderr).text(),
  ])
  await proc.exited
  if (!stdout.trim().startsWith("{")) throw new Error(`Biome gave no rdjson report: ${stderr}`)
  const report: { diagnostics: Diagnostic[] } = JSON.parse(stdout)
  return report.diagnostics
    .map(toFinding)
    .toSorted((left, right) => (left.line ?? 0) - (right.line ?? 0))
}

test("no rule with a known false positive is in recommended", () => {
  const noisy = ruleFolders
    .filter((folder) => existsSync(join(repo, "rules", folder, "fixtures/known-false-positive.ts")))
    .map(camelCase)
  expect(noisy).toContain("noCommentedOutCode")
  const recommended = manifest.plugins.presets.recommended ?? []
  expect(noisy.filter((name) => recommended.includes(name))).toEqual([])
})

test("presets/recommended loads each of its rules through the package export", async () => {
  const recommended = manifest.plugins.presets.recommended ?? []
  const rules = new Set(await lintWithPreset("recommended", "all-rules.ts"))
  expect(recommended).toContain("noChangeNarration")
  expect(rules.size).toBe(recommended.length)
  expect([...rules].toSorted()).toEqual(recommended.toSorted())
})

test("presets/strict loads every declared rule through the package export", async () => {
  const rules = new Set(await lintWithPreset("strict", "all-rules.ts"))
  expect(rules.size).toBe(declared.length)
  expect([...rules].toSorted()).toEqual(declared.toSorted())
})

const fallbackFinding = { rule: "noFallbackInAssertion", line: 105, severity: "WARNING" }
const swallowedFinding = { rule: "noSwallowedRejection", line: 152, severity: "WARNING" }
const checkedFindings = [
  fallbackFinding,
  { rule: "noPlanIdInComment", line: 141, severity: "INFO" },
  swallowedFinding,
  { rule: "noMissingMatchEquality", line: 163, severity: "WARNING" },
  { rule: "noUnguardedAssertionLoop", line: 168, severity: "INFO" },
  { rule: "noMixedStatusAssertion", line: 173, severity: "WARNING" },
]

test.each([
  ["strict", checkedFindings],
  ["recommended", [fallbackFinding]],
])(
  "presets/%s reports its share of six rules once each, at their severity",
  async (preset, expected) => {
    const findings = await findingsWithPlugins(
      [`biome-plugin-aislop/presets/${preset}`],
      "all-rules.ts",
    )
    const names = checkedFindings.map(({ rule }) => rule)
    expect(findings.filter(({ rule }) => names.includes(rule))).toEqual(expected)
  },
)

const outsideTests = ["**", "!**/*.test.ts"]

test.each([
  ["no-swallowed-rejection", swallowedFinding],
  ["no-fallback-in-assertion", fallbackFinding],
])("%s.ts loads alone by its path and follows its includes", async (folder, expected) => {
  const path = `./node_modules/biome-plugin-aislop/rules/${folder}/${folder}.ts`
  const entry = { path, includes: outsideTests }
  expect(await findingsWithPlugins([path], "all-rules.ts")).toEqual([expected])
  expect(await findingsWithPlugins([entry], "all-rules.ts")).toEqual([expected])
  expect(await findingsWithPlugins([entry], "all-rules.ts", "all-rules.test.ts")).toEqual([])
})

test("a rule path that does not exist fails instead of reporting nothing", async () => {
  const path =
    "./node_modules/biome-plugin-aislop/rules/no-swallowed-rejection/no-swallowed-rejection.grit"
  await expect(findingsWithPlugins([path], "all-rules.ts")).rejects.toThrow("couldn't find")
})

test("a preset entry with includes, as the README shows, skips the excluded files", async () => {
  const entry = { path: "biome-plugin-aislop/presets/strict", includes: outsideTests }
  expect(await lintWithPlugins([entry], "all-rules.ts", "all-rules.test.ts")).toEqual([])
  const rules = new Set(await lintWithPlugins([entry], "all-rules.ts"))
  expect([...rules].toSorted()).toEqual(declared.toSorted())
})

test("one rule file listed by its node_modules path, with includes, scopes that rule", async () => {
  const entry = {
    path: "./node_modules/biome-plugin-aislop/rules/no-double-assertion/no-double-assertion.grit",
    includes: outsideTests,
  }
  const plugins = ["biome-plugin-aislop/presets/recommended", entry]
  const recommended = manifest.plugins.presets.recommended ?? []
  const inTests = new Set(await lintWithPlugins(plugins, "all-rules.ts", "all-rules.test.ts"))
  expect([...inTests].toSorted()).toEqual(recommended.toSorted())
  const elsewhere = new Set(await lintWithPlugins(plugins, "all-rules.ts"))
  expect([...elsewhere].toSorted()).toEqual([...recommended, "noDoubleAssertion"].toSorted())
})

test("a biome-ignore comment with the package rule name drops only that finding", async () => {
  expect(await lintWithPreset("recommended", "suppressed.ts")).toEqual([
    "noPlaceholderValue",
    "noPlaceholderValue",
  ])
})

test("a biome-ignore comment for each migrated or added rule leaves only its unsuppressed twin", async () => {
  const strict = ["biome-plugin-aislop/presets/strict"]
  expect(await findingsWithPlugins(strict, "suppressed-pairs.ts")).toEqual([
    { rule: "noSwallowedRejection", line: 10, severity: "WARNING" },
    { rule: "noFallbackInAssertion", line: 15, severity: "WARNING" },
    { rule: "noMissingMatchEquality", line: 21, severity: "WARNING" },
    { rule: "noUnguardedAssertionLoop", line: 28, severity: "INFO" },
    { rule: "noMixedStatusAssertion", line: 34, severity: "WARNING" },
  ])
})
