import { describe, expect, test } from "bun:test"

type Row = { id: string; total: number }
declare const rows: Row[]
declare const other: Row[]
declare const report: { items: Row[]; extra: Row[] }
declare const strict: boolean
declare const expectedIds: string[]
declare function load(): Row[]

test("a check on another list", () => {
  expect(other.length).toBe(2)
  for (const row of rows) expect(row.total).toBe(3)
})

test("a check on another path", () => {
  expect(report.extra).toHaveLength(2)
  for (const row of report.items) expect(row.total).toBe(3)
})

test("a check after the loop", () => {
  for (const row of rows) expect(row.total).toBe(3)
  expect(rows.length).toBe(2)
})

test("a check inside a condition or a callback", () => {
  if (strict) expect(rows.length).toBe(2)
  strict && expect(rows).toHaveLength(2)
  queueMicrotask(() => expect(rows).toHaveLength(2))
  for (const row of rows) expect(row.total).toBe(3)
})

test("a list replaced after the check", () => {
  let loaded = load()
  expect(loaded).toHaveLength(2)
  loaded = load()
  for (const row of loaded) expect(row.total).toBe(3)
})

test("a member or its owner replaced after the check", () => {
  let current = report
  expect(current.items).toHaveLength(2)
  current.items = load()
  for (const row of current.items) expect(row.total).toBe(3)
  expect(current.items).toHaveLength(2)
  current = { items: [], extra: [] }
  for (const row of current.items) expect(row.total).toBe(3)
})

test("a list changed after the check", () => {
  const loaded = load()
  expect(loaded).toHaveLength(2)
  loaded.splice(0)
  for (const row of loaded) expect(row.total).toBe(3)
  expect(loaded).toHaveLength(2)
  if (strict) loaded.length = 0
  for (const row of loaded) expect(row.total).toBe(3)
  expect(loaded).toHaveLength(2)
  while (loaded.length > 0) (loaded as Row[]).pop()
  for (const row of loaded) expect(row.total).toBe(3)
})

describe("a check in a sibling test", () => {
  test("has two rows", () => {
    expect(rows).toHaveLength(2)
  })

  test("has a total in each row", () => {
    for (const row of rows) expect(row.total).toBe(3)
  })
})

test("a check that an empty list passes", () => {
  expect(rows.length).toBe(0)
  expect(rows).toHaveLength(expectedIds.length)
  expect(rows.length).toBeGreaterThanOrEqual(0)
  expect(rows.map((row) => row.id)).toEqual(expectedIds)
  expect(rows).toEqual([])
  expect(rows.map((row) => row.id)).not.toContain("r9")
  expect(rows.length).not.toBe(2)
  for (const row of rows) expect(row.total).toBe(3)
})

test("uniqueness and a filtered list", () => {
  expect(new Set(rows).size).toBe(rows.length)
  expect(rows.filter((row) => row.total > 3)).toEqual([])
  expect(rows.filter((row) => row.total === 3)).toHaveLength(2)
  for (const row of rows) expect(row.total).toBe(3)
})

test("a const list that is empty or changes", () => {
  const none: Row[] = []
  const some = [{ id: "r1", total: 3 }]
  some.pop()
  for (const row of none) expect(row.total).toBe(3)
  for (const row of some) expect(row.total).toBe(3)
})

test("a list changed through a grouped method", () => {
  const loaded = load()
  expect(loaded.length).toBe(2);
  (loaded.splice)(0)
  for (const row of loaded) expect(row.total).toBe(3)
  expect(report.items).toHaveLength(2);
  ((report.items)["pop"]!)()
  for (const row of report.items) expect(row.total).toBe(3)
})

test("a list changed by the check itself", () => {
  const loaded = load()
  expect(loaded.length, String(loaded.splice(0))).toBe(1)
  for (const row of loaded) expect(row.total).toBe(3)
})

test("a member or a size written with a bracket key", () => {
  const key = strict ? "items" : "extra"
  expect(report.items).toHaveLength(2)
  report["items"] = []
  for (const row of report.items) expect(row.total).toBe(3)
  expect(report.items).toHaveLength(2)
  report[key] = []
  for (const row of report.items) expect(row.total).toBe(3)
  expect(report.items).toHaveLength(2)
  report.items["length"] = 0
  for (const row of report.items) expect(row.total).toBe(3)
})
