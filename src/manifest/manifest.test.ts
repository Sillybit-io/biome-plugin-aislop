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

async function lintWithPlugins(
  plugins: PluginEntry[],
  fixture: string,
  name = basename(fixture),
): Promise<string[]> {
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
  const report: { diagnostics?: { message?: string }[] } = JSON.parse(stdout)
  return (report.diagnostics ?? []).map(
    (diagnostic) => /^aislop\/([A-Za-z]+):/.exec(diagnostic.message ?? "")?.[1] ?? "unknown",
  )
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

const outsideTests = ["**", "!**/*.test.ts"]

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
