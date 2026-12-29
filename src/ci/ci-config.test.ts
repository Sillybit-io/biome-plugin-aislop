import { expect, test } from "bun:test"
import { readFileSync } from "node:fs"
import { join } from "node:path"

type Step = {
  name?: string
  uses?: string
  run?: string
  with?: Record<string, unknown>
  env?: Record<string, string>
}
type Workflow = {
  on?: unknown
  permissions?: Record<string, string>
  jobs: Record<string, { if?: string; permissions?: unknown; steps: Step[] }>
}
type Renovate = {
  extends?: string[]
  minimumReleaseAge?: string
  schedule?: string[]
  packageRules?: { matchPackageNames?: string[]; groupName?: string }[]
}

const repo = join(import.meta.dir, "..", "..")
const read = (path: string) => readFileSync(join(repo, path), "utf8")
const readWorkflow = (name: string) =>
  Bun.YAML.parse(read(`.github/workflows/${name}.yml`)) as Workflow
const workflow = readWorkflow("ci")
const release = readWorkflow("release")
const renovate: Renovate = JSON.parse(read("renovate.json"))

const steps = Object.entries({ ci: workflow, release }).flatMap(([file, { jobs }]) =>
  Object.entries(jobs).flatMap(([job, { steps }]) =>
    steps.map((step, index) => ({ step, label: `${file} ${job} step ${index + 1}` })),
  ),
)
const releaseRuns = release.jobs.release?.steps.map((step) => step.run ?? "") ?? []
const actionSteps = steps.filter(({ step }) => step.uses !== undefined)

test("the workflow has the four jobs", () => {
  expect(Object.keys(workflow.jobs).toSorted()).toEqual(
    ["actionlint", "gitleaks", "test", "zizmor"].toSorted(),
  )
})

test("the workflow token only reads, and no job widens it", () => {
  expect(workflow.permissions).toEqual({ contents: "read" })
  for (const [job, { permissions }] of Object.entries(workflow.jobs)) {
    expect({ job, permissions }).toEqual({ job, permissions: undefined })
  }
})

test.each(actionSteps.map(({ label, step }) => [label, step.uses ?? ""]))(
  "%s pins %s to a full commit SHA",
  (_label, uses) => {
    expect(uses).toMatch(/@[0-9a-f]{40}$/)
  },
)

const labelsWhere = (keep: (step: Step) => boolean) =>
  steps.filter(({ step }) => keep(step)).map(({ label }) => label)
const stepAt = (label: string) => steps.find((entry) => entry.label === label)?.step

test.each(labelsWhere((step) => step.run?.includes("docker run") === true))(
  "%s runs its container by digest",
  (label) => {
    expect(stepAt(label)?.run).toMatch(/@sha256:[0-9a-f]{64}\s/)
  },
)

test.each(labelsWhere((step) => step.uses?.startsWith("actions/checkout@") === true))(
  "%s keeps no credentials",
  (label) => {
    expect(stepAt(label)?.with?.["persist-credentials"]).toBe(false)
  },
)

test("the test job installs from the lockfile without scripts and runs the check", () => {
  const runs = workflow.jobs.test?.steps.map((step) => step.run ?? "") ?? []
  expect(runs).toContain("bun install --frozen-lockfile --ignore-scripts")
  expect(runs).toContain("bun run check")
})

test.each(labelsWhere((step) => step.run !== undefined))(
  "%s keeps workflow expressions out of its script",
  (label) => {
    expect(stepAt(label)?.run).not.toMatch(/\$\{\{/)
  },
)

test("the release workflow starts only by hand, with a patch, minor or major choice", () => {
  expect(release.on).toEqual({
    workflow_dispatch: {
      inputs: {
        bump: expect.objectContaining({ type: "choice", options: ["patch", "minor", "major"] }),
      },
    },
  })
})

test("only the release job may write, and only when started on main", () => {
  expect(release.permissions).toEqual({ contents: "read" })
  expect(Object.keys(release.jobs)).toEqual(["release"])
  expect(release.jobs.release?.permissions).toEqual({ contents: "write" })
  expect(release.jobs.release?.if).toBe("github.ref == 'refs/heads/main'")
})

test("the release job runs the full check before it pushes, and pushes only its tag", () => {
  expect(releaseRuns).toContain("bun install --frozen-lockfile --ignore-scripts")
  const check = releaseRuns.indexOf("bun run check")
  const push = releaseRuns.findIndex((run) => run.includes("git push"))
  const pushLines = releaseRuns
    .join("\n")
    .split("\n")
    .filter((line) => line.includes("git push"))
  expect(check).toBeGreaterThan(-1)
  expect(push).toBeGreaterThan(check)
  expect(pushLines).toEqual(['git push origin "refs/tags/v$VERSION"'])
})

test("release notes use the previous stable tag only when one exists", () => {
  const create = release.jobs.release?.steps.find(
    ({ name }) => name === "Create the GitHub release",
  )
  expect(create?.env?.PREVIOUS_TAG).toMatch(/^\$\{\{ steps\.version\.outputs\.previous_tag \}\}$/)
  expect(create?.run).toContain(
    'if [[ -n "$PREVIOUS_TAG" ]]; then\n  args+=(--notes-start-tag "$PREVIOUS_TAG")\nfi',
  )
})

test("Renovate groups every update weekly, waits 3 days and pins action digests", () => {
  expect(renovate.extends).toContain("helpers:pinGitHubActionDigests")
  expect(renovate.minimumReleaseAge).toBe("3 days")
  expect(renovate.schedule).toEqual(["before 6am on monday"])
  expect(renovate.packageRules).toContainEqual(
    expect.objectContaining({ matchPackageNames: ["*"], groupName: "weekly updates" }),
  )
})
