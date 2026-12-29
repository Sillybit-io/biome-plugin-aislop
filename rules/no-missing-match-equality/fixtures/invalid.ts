import { expect, test } from "bun:test"

declare const page: string
declare const feed: string

test("the page and the feed show the same build", () => {
  expect(/build (\d+)/.exec(page)?.[1]).toBe(/build (\d+)/.exec(feed)?.[1])
  expect(/build (\d+)/.exec(page)?.[1]).toEqual(/id="(\d+)"/.exec(feed)?.[1])
  expect(/(\w+) (\d+)/i.exec(page)?.[2]).toStrictEqual(/build (\d+)/.exec(feed)?.[1])
  expect(/(\w+) (\d+)/.exec(page)?.[2], "same build").toBe(/(\w+) (\d+)/.exec(feed)?.[2])
  expect((/build (\d+)/.exec(page))?.[1]).toBe((/build (\d+)/.exec(feed)?.[1]))
  expect(/build (\d+)/.exec(page.trim())?.[1]).toBe(/build (\d+)/.exec(feed.slice(1))?.[1])
  expect(
    /build (\d+)/.exec(page)?.[1],
  ).toBe(
    /build (\d+)/.exec(feed)?.[1],
  )
})
