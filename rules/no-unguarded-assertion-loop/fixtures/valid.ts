import { describe, expect, test } from "bun:test"

type Row = { id: string; total: number; run(): void }
declare const rows: Row[]
declare const report: { title: string }
declare function sum(rows: Row[]): number
declare function stream(): AsyncIterable<Row>
declare const events: AsyncIterable<Row>
const marks = ["low", "high"]
const levels = ["low", "high"] as const

test("a fixed list", () => {
  const local = [...rows, { id: "r1", total: 3 }]
  for (const mark of marks) expect(report.title).toContain(mark)
  for (const level of levels) expect(level).not.toBe("")
  for (const row of local) expect(row.id).toMatch(/^r/)
  for (const mark of ["low", "high"]) expect(mark).not.toBe("")
})

test("a check that does not read the item", () => {
  let total = 0
  for (const row of rows) {
    total += row.total
    expect(report.title).toBe("Totals")
    expect(report.title, row.id).toBe("Totals")
  }
  expect(total).toBe(sum(rows))
})

test("a check in a nested callback", () => {
  for (const row of rows) {
    queueMicrotask(() => expect(row.total).toBe(3))
    expect(() => row.run()).not.toThrow()
  }
})

test("a name that shadows the item", () => {
  for (const row of rows) {
    row.run()
    {
      const row = report
      expect(row.title).toBe("Totals")
    }
  }
})

test("a loop that is not a direct statement, or not over a plain list", async () => {
  if (rows.length > 0) {
    for (const row of rows) expect(row.total).toBe(3)
  }
  for (const [key, value] of Object.entries(report)) expect(value).toBe(key)
  for await (const row of events) expect(row.total).toBe(3)
  for await (const row of stream()) expect(row.total).toBe(3)
})

test("a value built from the item", () => {
  for (const row of rows) {
    const doubled = row.total * 2
    expect(doubled).toBe(6)
  }
})

describe("tests made from a list", () => {
  for (const row of rows) {
    test(row.id, () => {
      expect(row.total).toBe(3)
    })
  }
})

export function checkRows(list: Row[]): void {
  for (const row of list) expect(row.total).toBe(3)
}

declare const groups: { items: Row[] }[]

test("a list at an index that only a run can tell", () => {
  const index = groups.length - 1
  for (const row of groups[index].items) expect(row.total).toBe(3)
})

test("a const list emptied in or after the loop", () => {
  const popped = [1]
  for (const item of popped) expect(item).toBe(1)
  popped.pop()
  const cleared = [1]
  for (const item of cleared) {
    expect(item).toBe(1)
    cleared.length = 0
  }
})
