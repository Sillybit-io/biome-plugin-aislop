import { expect, test } from "bun:test"

const page = "no build here"
const feed = "none here either"

test("passes although neither text names a build", () => {
  expect(/build (\d+)/.exec(page)?.[1]).toBe(/build (\d+)/.exec(feed)?.[1])
})

test("fails when the page names no build", () => {
  const build = /build (\d+)/.exec(page)?.[1]
  expect(build).toBeDefined()
  expect(build).toBe(/build (\d+)/.exec(feed)?.[1])
})
