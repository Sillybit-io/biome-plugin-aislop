import { expect, test } from "bun:test"
import { join } from "node:path"
import { lintFixture } from "../../src/rule-test/lint-fixture.ts"

const rule = join(import.meta.dir, "no-unchecked-fetch-response.ts")
const fixture = (name: string) => join(import.meta.dir, "fixtures", name)

test("noUncheckedFetchResponse reports each fetch whose body is read with no status check", async () => {
  const findings = await lintFixture(rule, fixture("invalid.ts"))
  const sorted = findings.toSorted((left, right) => left.line - right.line)
  expect(sorted).toEqual(
    [4, 9, 14, 17, 21].map((line) => ({ rule: "noUncheckedFetchResponse", line })),
  )
})

test("noUncheckedFetchResponse ignores other fetch names, checked responses, JSDoc examples and local fetch", async () => {
  expect(await lintFixture(rule, fixture("valid.ts"))).toEqual([])
})
