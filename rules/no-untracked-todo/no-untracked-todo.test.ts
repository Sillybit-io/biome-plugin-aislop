import { expect, test } from "bun:test"
import { join } from "node:path"
import { lintFixture } from "../../src/rule-test/lint-fixture.ts"

const rule = join(import.meta.dir, "no-untracked-todo.ts")
const fixture = (name: string) => join(import.meta.dir, "fixtures", name)

test("noUntrackedTodo reports each marked comment once, at its line", async () => {
  const findings = await lintFixture(rule, fixture("invalid.ts"))
  const sorted = findings.toSorted((left, right) => left.line - right.line)
  expect(sorted).toEqual([1, 3, 6, 8, 10].map((line) => ({ rule: "noUntrackedTodo", line })))
})

test("noUntrackedTodo ignores its known false positives", async () => {
  expect(await lintFixture(rule, fixture("valid.ts"))).toEqual([])
})
