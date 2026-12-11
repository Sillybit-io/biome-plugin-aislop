// Release helper: picks the next version from the release tags and writes it into package.json.
import { readFileSync, writeFileSync } from "node:fs"
import { resolve } from "node:path"

export type Bump = "patch" | "minor" | "major"
type Version = [number, number, number]

const bumps: readonly string[] = ["patch", "minor", "major"]
const releaseTag = /^v(0|[1-9]\d*)\.(0|[1-9]\d*)\.(0|[1-9]\d*)$/
const versionLine = /^ {2}"version": "[^"]*",$/m

const repo = resolve(import.meta.dir, "..", "..")

export function isBump(value: string): value is Bump {
  return bumps.includes(value)
}

function compare(a: Version, b: Version): number {
  return a[0] - b[0] || a[1] - b[1] || a[2] - b[2]
}

function latestRelease(tags: string[]): Version {
  let latest: Version = [0, 0, 0]
  for (const tag of tags) {
    const match = releaseTag.exec(tag.trim())
    if (match === null) continue
    const version: Version = [Number(match[1]), Number(match[2]), Number(match[3])]
    if (compare(version, latest) > 0) latest = version
  }
  return latest
}

export function nextVersion(tags: string[], bump: Bump): string {
  const [major, minor, patch] = latestRelease(tags)
  if (bump === "major") return `${major + 1}.0.0`
  if (bump === "minor") return `${major}.${minor + 1}.0`
  return `${major}.${minor}.${patch + 1}`
}

export function withVersion(packageJson: string, version: string): string {
  if (!versionLine.test(packageJson)) {
    throw new Error('package.json has no top-level version line like `  "version": "0.0.0",`.')
  }
  return packageJson.replace(versionLine, `  "version": "${version}",`)
}

function main(args: string[]): number {
  const bump = args[0] ?? ""
  if (!isBump(bump)) {
    console.error(`Usage: bun src/release/version.ts <patch|minor|major>. Got "${bump}".`)
    return 2
  }
  const tags = Bun.spawnSync(["git", "tag", "--list", "v*"], { cwd: repo })
  if (tags.exitCode !== 0) {
    console.error(`git tag --list exited ${tags.exitCode}: ${tags.stderr.toString().trim()}`)
    return 1
  }
  const version = nextVersion(tags.stdout.toString().split("\n"), bump)
  const path = resolve(repo, "package.json")
  writeFileSync(path, withVersion(readFileSync(path, "utf8"), version))
  console.log(version)
  return 0
}

if (import.meta.main) process.exit(main(process.argv.slice(2)))
