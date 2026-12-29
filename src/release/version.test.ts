import { expect, test } from "bun:test"
import { readFileSync } from "node:fs"
import { join } from "node:path"
import { isBump, releaseVersions, withVersion } from "./version.ts"

const repo = join(import.meta.dir, "..", "..")
const packageJson = readFileSync(join(repo, "package.json"), "utf8")

test.each([
  ["patch", "0.0.1"],
  ["minor", "0.1.0"],
  ["major", "1.0.0"],
] as const)("with no release tag, %s gives %s", (bump, version) => {
  expect(releaseVersions([], bump)).toEqual({ version, previousTag: "" })
})

test.each([
  ["patch", "1.4.3"],
  ["minor", "1.5.0"],
  ["major", "2.0.0"],
] as const)("from v1.4.2, %s gives %s", (bump, version) => {
  expect(releaseVersions(["v1.4.2"], bump)).toEqual({ version, previousTag: "v1.4.2" })
})

test("the highest release tag wins, compared by number", () => {
  expect(releaseVersions(["v0.9.0", "v0.10.0", "v0.2.5", ""], "patch")).toEqual({
    version: "0.10.1",
    previousTag: "v0.10.0",
  })
})

test("tags that are not plain release versions are skipped", () => {
  expect(releaseVersions(["v2.0.0-rc.1", "latest", "1.5.0", "v01.0.0", "v3.0"], "patch")).toEqual({
    version: "0.0.1",
    previousTag: "",
  })
})

test("v0.0.0 is a previous release when the tag exists", () => {
  expect(releaseVersions(["v0.0.0"], "patch")).toEqual({
    version: "0.0.1",
    previousTag: "v0.0.0",
  })
})

test("only patch, minor and major are bumps", () => {
  expect(["patch", "minor", "major"].every(isBump)).toBe(true)
  expect(["", "Patch", "prerelease"].some(isBump)).toBe(false)
})

test("withVersion changes only the top-level version", () => {
  const changed = withVersion(packageJson, "1.2.3")
  expect(JSON.parse(changed)).toEqual({ ...JSON.parse(packageJson), version: "1.2.3" })
  expect(changed.split("\n").length).toBe(packageJson.split("\n").length)
})

test("withVersion refuses text without a top-level version line", () => {
  expect(() => withVersion(JSON.stringify({ name: "x" }, null, 2), "1.0.0")).toThrow(
    "no top-level version line",
  )
})

test("the script refuses an unknown bump and leaves package.json alone", () => {
  const run = Bun.spawnSync(["bun", join(import.meta.dir, "version.ts"), "prerelease"])
  expect(run.exitCode).toBe(2)
  expect(run.stderr.toString()).toContain("<patch|minor|major>")
  expect(readFileSync(join(repo, "package.json"), "utf8")).toBe(packageJson)
})
