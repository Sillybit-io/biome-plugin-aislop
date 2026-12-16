// Inventory check only: every package in bun.lock has a row in SECURITY-REVIEW.md.
// A row is not an approval; the owner's yes on the lock digest is.
import { expect, test } from "bun:test"
import { readFileSync } from "node:fs"
import { join } from "node:path"

const root = join(import.meta.dir, "..", "..")
const entryPattern = /^\s*"[^"]+": \["((?:@[^@"/]+\/)?[^@"]+@[^"]+)", "",/gm

function lockedPackages(): string[] {
  const lock = readFileSync(join(root, "bun.lock"), "utf8")
  return [...new Set([...lock.matchAll(entryPattern)].map((match) => match[1] ?? ""))].sort()
}

function reviewedRows(): Set<string> {
  const review = readFileSync(join(root, "SECURITY-REVIEW.md"), "utf8")
  const rows = new Set<string>()
  for (const line of review.split("\n")) {
    const row = /^\| `([^`]+)` \|/.exec(line)
    if (row?.[1]) {
      rows.add(row[1])
    }
  }
  return rows
}

test("bun.lock lists packages", () => {
  const pkg: { devDependencies: Record<string, string> } = JSON.parse(
    readFileSync(join(root, "package.json"), "utf8"),
  )
  expect(lockedPackages()).toContain(`@biomejs/biome@${pkg.devDependencies["@biomejs/biome"]}`)
})

test("every locked name@version has an inventory row", () => {
  const rows = reviewedRows()
  const missing = lockedPackages().filter((spec) => !rows.has(spec))
  expect(missing).toEqual([])
})
