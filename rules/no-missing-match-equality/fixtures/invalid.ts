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

test("the capture number or the assertion is written another way", () => {
  expect(/build (\d+)/.exec(page)?.[0x1]).toBe(/build (\d+)/.exec(feed)?.[1])
  expect(/build (\d+)/.exec(page)?.[(1)]).toBe(/build (\d+)/.exec(feed)?.[1])
  expect(/build (\d+)/.exec(page)?.[1.0]).toBe(/build (\d+)/.exec(feed)?.[((0b1))])
  expect((/build (\d+)/.exec)(page)?.[1]!).toBe(/build (\d+)/["exec"](feed)?.[1] as string);
  (expect(/build (\d+)/.exec(page)?.[1])).toBe(/build (\d+)/.exec(feed)?.[1]);
  (expect(/build (\d+)/.exec(page)?.[1]).toEqual)(/build (\d+)/.exec(feed)?.[1])
})
