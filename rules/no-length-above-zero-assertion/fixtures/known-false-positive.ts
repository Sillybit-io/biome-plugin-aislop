import { expect, test } from "bun:test"

declare function searchLiveIndex(query: string): Promise<string[]>

test("the live index finds at least one page for a common word", async () => {
  const pages = await searchLiveIndex("the")
  expect(pages.length).toBeGreaterThan(0)
})
