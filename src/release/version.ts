import { appendFileSync, readFileSync, writeFileSync } from "node:fs"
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

function compare(left: Version, right: Version): number {
  return left[0] - right[0] || left[1] - right[1] || left[2] - right[2]
}

function latestRelease(tags: string[]): Version | undefined {
  let latest: Version | undefined
  for (const tag of tags) {
    const match = releaseTag.exec(tag.trim())
    if (match === null) continue
    const version: Version = [Number(match[1]), Number(match[2]), Number(match[3])]
    if (latest === undefined || compare(version, latest) > 0) latest = version
  }
  return latest
}

export function releaseVersions(
  tags: string[],
  bump: Bump,
): { version: string; previousTag: string } {
  const latest = latestRelease(tags)
  const [major, minor, patch] = latest ?? [0, 0, 0]
  const version =
    bump === "major"
      ? `${major + 1}.0.0`
      : bump === "minor"
        ? `${major}.${minor + 1}.0`
        : `${major}.${minor}.${patch + 1}`
  return { version, previousTag: latest === undefined ? "" : `v${latest.join(".")}` }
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
  const { version, previousTag } = releaseVersions(tags.stdout.toString().split("\n"), bump)
  const path = resolve(repo, "package.json")
  writeFileSync(path, withVersion(readFileSync(path, "utf8"), version))
  const output = process.env.GITHUB_OUTPUT
  if (output) appendFileSync(output, `version=${version}\nprevious_tag=${previousTag}\n`)
  console.log(version)
  return 0
}

if (import.meta.main) process.exit(main(process.argv.slice(2)))
