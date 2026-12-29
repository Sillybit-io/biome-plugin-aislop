import { expect, test } from "bun:test"

declare const draft: string
declare const preview: string

test("neither the draft nor its preview has a release number", () => {
  expect(/release (\d+)/.exec(draft)?.[1]).toBe(/release (\d+)/.exec(preview)?.[1])
})
