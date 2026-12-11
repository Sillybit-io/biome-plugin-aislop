// Checks that the repo's own Biome, knip and jscpd configs skip the rule fixtures.
import { expect, test } from "bun:test"
import { readFileSync } from "node:fs"
import { join } from "node:path"

const repo = join(import.meta.dir, "..", "..")
const readJson = (path: string): unknown => JSON.parse(readFileSync(join(repo, path), "utf8"))

test("biome.json skips the rule and repo-check fixtures", () => {
  const biome = readJson("biome.json") as { files?: { includes?: string[] } }
  expect(biome.files?.includes).toContain("!rules/*/fixtures")
  expect(biome.files?.includes).toContain("!src/**/fixtures")
})

test.each(["knip.json", ".jscpd.json"])("%s ignores every fixtures folder", (path) => {
  const config = readJson(path) as { ignore?: string[] }
  expect(config.ignore).toContain("**/fixtures/**")
})
