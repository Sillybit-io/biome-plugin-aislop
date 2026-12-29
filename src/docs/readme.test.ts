import { expect, test } from "bun:test"
import { readFileSync } from "node:fs"
import { join } from "node:path"

type Manifest = {
  plugins: { rules: Record<string, string>[]; presets: Record<string, string[]> }
}

const repo = join(import.meta.dir, "..", "..")
const read = (path: string) => readFileSync(join(repo, path), "utf8")
const readme = read("README.md")
const manifest: Manifest = JSON.parse(read("biome-manifest.json"))
const declared = manifest.plugins.rules.flatMap((group) => Object.keys(group))
const recommended = manifest.plugins.presets.recommended ?? []

const catalog = (readme.split("\n## Rules\n")[1]?.split("\n## ")[0] ?? "")
  .split("\n")
  .filter((line) => line.startsWith("| `"))
  .map((line) =>
    line
      .slice(1, -1)
      .split("|")
      .map((cell) => cell.trim().replaceAll("`", "")),
  )

test.each(declared)("the README catalog has a row for %s with its preset", (rule) => {
  const row = catalog.find((cells) => cells[0] === rule)
  if (row === undefined) throw new Error(`README catalog has no row for ${rule}`)
  expect(row[1]).toBeOneOf(["recommended", "strict"])
  expect(row[1] === "recommended").toBe(recommended.includes(rule))
})

test("the README catalog lists only manifest rules, once each", () => {
  expect(catalog.map((cells) => cells[0]).toSorted()).toEqual(declared.toSorted())
})

const riskMarks = ["🟢", "🟡", "🔴"]
const rulesSection = readme.split("\n## Rules\n")[1]?.split("\n## ")[0] ?? ""

test("the README catalog has a Risk column", () => {
  expect(rulesSection).toContain("| Rule | Preset | Severity | Risk |")
})

test.each(declared)("the README row for %s has one risk mark", (rule) => {
  const row = catalog.find((cells) => cells[0] === rule)
  if (row === undefined) throw new Error(`README catalog has no row for ${rule}`)
  expect(row[3]).toBeOneOf(riskMarks)
})

test("the README explains every risk mark in a legend under the table", () => {
  const fromTable = rulesSection.split("| Rule | Preset |")[1] ?? ""
  const afterTable = fromTable.slice(fromTable.indexOf("\n\n"))
  for (const mark of riskMarks) {
    expect(afterTable).toMatch(new RegExp(`^- ${mark} \\S`, "mu"))
  }
})

test("every 🔴 rule ships in strict only", () => {
  const red = catalog.filter((cells) => cells[3] === "🔴")
  expect(red.map(([rule]) => rule)).toContain("noRestatingComment")
  for (const [rule, preset] of red) {
    expect(`${rule}: ${preset}`).toBe(`${rule}: strict`)
    expect(recommended).not.toContain(rule)
  }
})

test.each([
  ["noPlanIdInComment", "strict", "information", "🔴"],
  ["noFallbackInAssertion", "recommended", "warning", "🟡"],
  ["noSwallowedRejection", "strict", "warning", "🟡"],
  ["noMissingMatchEquality", "strict", "warning", "🟡"],
  ["noUnguardedAssertionLoop", "strict", "information", "🔴"],
  ["noMixedStatusAssertion", "strict", "warning", "🟡"],
])("the README row for %s says %s, %s and %s", (rule, preset, severity, risk) => {
  const row = catalog.find((cells) => cells[0] === rule)
  expect(row?.slice(0, 4)).toEqual([rule, preset, severity, risk])
})

test.each([
  ["noSwallowedRejection", "no-swallowed-rejection"],
  ["noFallbackInAssertion", "no-fallback-in-assertion"],
])("the README maps the old file of %s to the one the manifest names", (rule, file) => {
  expect(readme).toContain(`- \`${rule}\`: \`${file}.grit\` is now \`${file}.ts\`.`)
  const paths = manifest.plugins.rules.flatMap((group) => group[rule] ?? [])
  expect(paths).toEqual([`./rules/${file}/${file}.ts`])
})

const pairs = [
  "suspicious/noConditionalExpect",
  "suspicious/noSkippedTests",
  "suspicious/noMisplacedAssertion",
  "style/noNestedTernary",
  "complexity/noExcessiveLinesPerFunction",
  "nursery/noUnsafeTypeAssertion",
  "nursery/useExpectToContain",
]

const pairingSection =
  readme.split("\n### Biome rules that pair well\n")[1]?.split(/\n#{2,3} /)[0] ?? ""
const namedPairs = pairingSection
  .split("\n")
  .flatMap((line) => /^- `([a-z]+\/[A-Za-z]+)`/.exec(line)?.[1] ?? [])

type Schema = { $defs: Record<string, { properties?: Record<string, unknown> }> }
const schema: Schema = JSON.parse(read("node_modules/@biomejs/biome/configuration_schema.json"))

test("the README pairing section names exactly the seven Biome rules to pair with", () => {
  expect(namedPairs.toSorted()).toEqual(pairs.toSorted())
})

test.each(pairs)("the Biome schema holds %s under its group", (pair) => {
  const [group = "", rule = ""] = pair.split("/")
  const groupDef = `${group.charAt(0).toUpperCase()}${group.slice(1)}`
  const properties = schema.$defs[groupDef]?.properties
  if (properties === undefined) throw new Error(`the Biome schema has no group ${groupDef}`)
  expect(Object.keys(properties)).toContain(rule)
})

test("LICENSE holds the CC BY-ND 4.0 legal code", () => {
  expect(read("LICENSE")).toStartWith("Attribution-NoDerivatives 4.0 International")
})

test("package.json uses the CC-BY-ND-4.0 license id", () => {
  const pkg: { license?: string } = JSON.parse(read("package.json"))
  expect(pkg.license).toBe("CC-BY-ND-4.0")
})

test("README and NOTICE state the no-derivatives limit plainly", () => {
  for (const text of [readme, read("NOTICE")]) {
    expect(text).toContain("CC BY-ND 4.0")
    expect(text).toContain("not an OSI-approved open-source license")
    expect(text).toContain("Creative Commons advises against")
  }
})
