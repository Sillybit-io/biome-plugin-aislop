import { expect, test } from "bun:test"

declare const page: string
declare const feed: string
declare const index: number
declare const pattern: RegExp
declare const user: { tags?: string[]; exec(text: string): string[] | null } | undefined

test("a negated comparison", () => {
  expect(/build (\d+)/.exec(page)?.[1]).not.toBe(/build (\d+)/.exec(feed)?.[1])
  expect(/build (\d+)/.exec(page)?.[1]).not.toEqual(/build (\d+)/.exec(feed)?.[1])
})

test("a whole match, a named group or a dynamic index", () => {
  expect(/build (\d+)/.exec(page)?.[0]).toBe(/build (\d+)/.exec(feed)?.[0])
  expect(/build (\d+)/.exec(page)?.[1]).toBe(/build \d+/.exec(feed)?.[0])
  expect(/build (\d+)/.exec(page)).toEqual(/build (\d+)/.exec(feed))
  expect(/(?<build>\d+)/.exec(page)?.groups?.build).toBe(/(?<build>\d+)/.exec(feed)?.groups?.build)
  expect(/build (\d+)/.exec(page)?.[index]).toBe(/build (\d+)/.exec(feed)?.[index])
  expect(/build (\d+)/.exec(page)?.["1"]).toBe(/build (\d+)/.exec(feed)?.["1"])
})

test("one side that cannot be missing without a failure", () => {
  expect(/build (\d+)/.exec(page)?.[1]).toBe("42")
  expect(/build (\d+)/.exec(page)?.[1]).toBe(/build (\d+)/.exec(feed)![1])
  expect(/build (\d+)/.exec(page)![1]).toBe(/build (\d+)/.exec(feed)?.[1])
})

test("a saved capture", () => {
  const build = /build (\d+)/.exec(page)?.[1]
  const match = /build (\d+)/.exec(feed)
  expect(build).toBe(/build (\d+)/.exec(feed)?.[1])
  expect(/build (\d+)/.exec(page)?.[1]).toBe(match?.[1])
})

test("a match call, a saved pattern or another optional value", () => {
  expect(page.match(/build (\d+)/)?.[1]).toBe(feed.match(/build (\d+)/)?.[1])
  expect(pattern.exec(page)?.[1]).toBe(pattern.exec(feed)?.[1])
  expect(user?.tags?.[1]).toBe(user?.tags?.[1])
  expect(user?.exec(page)?.[1]).toBe(user?.exec(feed)?.[1])
  expect(/build (\d+)/.exec(page)?.[1]?.length).toBe(/build (\d+)/.exec(feed)?.[1]?.length)
})

test("a matcher that is not an equality", () => {
  expect(/build (\d+)/.exec(page)?.[1]).toContain(/build (\d+)/.exec(feed)?.[1])
})

test("a grouped negation or a key that is not a capture number", () => {
  (expect(/build (\d+)/.exec(page)?.[1]).not).toBe(/build (\d+)/.exec(feed)?.[1])
  expect(/build (\d+)/.exec(page)?.[(0)]).toBe(/build (\d+)/.exec(feed)?.[0x0])
  expect(/build (\d+)/.exec(page)?.[("1")]).toBe(/build (\d+)/.exec(feed)?.[("1")])
  expect(/build (\d+)/.exec(page)?.[(index)]).toBe(/build (\d+)/.exec(feed)?.[(index)])
  expect(/build (\d+)/.exec(page)?.[1.5]).toBe(/build (\d+)/.exec(feed)?.[1.5])
  expect(/build (\d+)/.exec(page)?.[-1]).toBe(/build (\d+)/.exec(feed)?.[-1])
})
