import { expect, it, test } from "bun:test"

type Row = { id: string; total: number; tags: string[] }
declare const rows: Row[]
declare const pairs: [string, number][]
declare const report: { title: string; items: Row[] }
declare const names: string[]
declare function load(): Row[]
declare const settled: { done: Promise<number> }[]

test("checks one output and each item", () => {
  expect(report.title).toBe("Totals")
  for (const row of rows) {
    expect(row.total).toBe(3)
  }
})

it("checks several values of each item", async () => {
  const loaded = load()
  for (const row of loaded) {
    expect(row.id).toMatch(/^r/)
    expect(row.total).toBeGreaterThan(0)
    expect(row.tags).toEqual([])
  }
  for (const { done } of settled) await expect(done).resolves.toBe(1)
})

test("checks destructured items", () => {
  for (const [name, count] of pairs) expect(`${name}: ${count}`).toBe("a: 1")
  for (const { id, tags: [firstTag] } of report.items) {
    if (id !== "") expect(firstTag).toBe("new")
  }
  for (const [, ...counts] of pairs) expect(counts).not.toEqual([])
})

test.each([["a"], ["b"]])("has %s in each row", (tag) => {
  expect(tag).not.toBe("")
  for (const row of rows) expect(row.tags).toContain(tag)
})

it.each(names)("lists %s", function (name) {
  for (const row of rows) expect(names, name).toContain(row.id)
})

test.each`
  tag
  ${"a"}
`("has $tag in each row", ({ tag }) => {
  for (const row of rows) expect(row.tags).toContain(tag)
})

test("takes options before the callback", { timeout: 50 }, () => {
  for (const row of rows as Row[]) expect(row.total).toBe(3)
})

test("collects the items in the test", () => {
  const seen: string[] = []
  rows.forEach((row) => seen.push(row.id))
  for (const id of seen) expect(id).toMatch(/^r/)
})

test("checks each item through a grouped assertion", () => {
  for (const row of rows) (expect(row.total)).toBe(3)
  for (const row of rows) ((expect)(row.total).not.toBe)(4)
  for (const row of rows) (expect(row.total).not)["toBe"](4)
});

(test)("is grouped itself", () => {
  for (const row of rows) expect(row.total).toBe(3)
})
