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

test("a member or a size written with an escaped key", () => {
  const loaded = load()
  expect(report.items).toHaveLength(2)
  report["\u0069tems"] = []
  for (const row of report.items) expect(row.total).toBe(3)
  expect(loaded).toHaveLength(2)
  loaded["l\x65ngth"] = 0
  for (const row of loaded) expect(row.total).toBe(3)
  expect(loaded).toHaveLength(2)
  loaded["\u{70}op"]()
  for (const row of loaded) expect(row.total).toBe(3)
})

declare const nested: { groups: { items: Row[] }[] }

test("a list at a fixed index, without a check or with a stale one", () => {
  for (const row of nested.groups[0].items) expect(row.total).toBe(3)
  expect(nested.groups[1].items).toHaveLength(2)
  for (const row of nested.groups[0].items) expect(row.total).toBe(3)
  expect(nested.groups[0].items).toHaveLength(2)
  nested.groups[0x0].items = []
  for (const row of nested.groups[0].items) expect(row.total).toBe(3)
  expect(nested.groups[0].items).toHaveLength(2)
  nested.groups.shift()
  for (const row of nested.groups[0].items) expect(row.total).toBe(3)
  expect(nested.groups[0].items).toHaveLength(2)
  nested.groups.reverse()
  for (const row of nested.groups[0].items) expect(row.total).toBe(3)
})

test("an awaited or a grouped check that an empty list passes", async () => {
  await expect(rows).toHaveLength(0)
  await expect(rows).resolves.toHaveLength(2)
  expect((rows.map)((row) => row.id)).toEqual([])
  expect((rows.filter)((row) => row.total === 3)).toEqual(["r1"])
  for (const row of rows) expect(row.total).toBe(3)
})

test("a grouped check that an empty list passes", () => {
  (expect(rows)).toHaveLength(0);
  (expect(rows).not).toHaveLength(2);
  (expect(other)).toHaveLength(2)
  for (const row of rows) expect(row.total).toBe(3)
})

test("a list at a grouped or an unknown index", () => {
  const index = nested.groups.length - 1
  for (const row of nested.groups[(0)].items) expect(row.total).toBe(3)
  expect(nested.groups[0].items).toHaveLength(2)
  nested.groups[(0)].items = []
  for (const row of nested.groups[0].items) expect(row.total).toBe(3)
  expect(nested.groups[0].items).toHaveLength(2)
  nested.groups[index].items = []
  for (const row of nested.groups[0].items) expect(row.total).toBe(3)
  expect(nested.groups[0].items).toHaveLength(2)
  nested.groups[index].items.pop()
  for (const row of nested.groups[0].items) expect(row.total).toBe(3)
})

test("a member of an unknown name emptied after the check", () => {
  const key = strict ? "items" : "extra"
  expect(report.items).toHaveLength(2)
  report[key].length = 0
  for (const row of report.items) expect(row.total).toBe(3)
})

test("a list that toEqual treats like an empty one", () => {
  const missing = undefined
  const none = [undefined, undefined]
  expect(rows.map(() => undefined)).toEqual([undefined])
  expect(rows.map(() => undefined)).toEqual([(void 0), missing])
  expect(rows.map(() => undefined)).toEqual([,])
  expect(rows.map(() => undefined)).toEqual(none)
  for (const row of rows) expect(row.total).toBe(3)
})

test("a list changed through a borrowed method", () => {
  const loaded = load()
  expect(loaded).toHaveLength(2)
  loaded.splice.call(loaded, 0)
  for (const row of loaded) expect(row.total).toBe(3)
  expect(loaded).toHaveLength(2);
  (Array.prototype.splice)["apply"]((loaded as Row[]), [0, 2])
  for (const row of loaded) expect(row.total).toBe(3)
  expect(report.items).toHaveLength(2)
  report.items.pop.call(report.items)
  for (const row of report.items) expect(row.total).toBe(3)
  expect(nested.groups[0].items).toHaveLength(2)
  nested.groups.reverse.call(nested.groups)
  for (const row of nested.groups[0].items) expect(row.total).toBe(3)
})

test("a list compared with its own items, which an empty list lacks", () => {
  const [first, second] = rows
  const last = rows[rows.length - 1]
  const want = [rows.at(0)]
  expect(rows).toEqual([rows[0]])
  expect(rows).toEqual([rows["0"]!, rows.find((row) => row.total === 3) as Row])
  expect(rows).toEqual([first, second])
  expect(rows).toEqual([last])
  expect(rows).toEqual(want)
  expect(rows.map((row) => row.id)).toEqual([rows[0]?.id.trim()])
  expect(rows.map((row) => row.id)).toEqual([rows.map((row) => row.id)[0]])
  for (const row of rows) expect(row.total).toBe(3)
  expect(report.items.map((row) => row)).toEqual([report.items.at(0)])
  for (const row of report.items) expect(row.total).toBe(3)
})

test("a member replaced through a call after the check", () => {
  const items: Row[] = []
  const change = { extra: [], ...report }
  expect(report.items).toHaveLength(2)
  Object.assign(report, { items: [] })
  for (const row of report.items) expect(row.total).toBe(3)
  expect(report.items).toHaveLength(2);
  (Object["assign"])((report as object), { extra: [] }, { items })
  for (const row of report.items) expect(row.total).toBe(3)
  expect(report.items).toHaveLength(2)
  Object.assign(report, change)
  for (const row of report.items) expect(row.total).toBe(3)
  expect(report.items).toHaveLength(2)
  Object.assign(report.items, { length: 0 })
  for (const row of report.items) expect(row.total).toBe(3)
  expect(nested.groups[0].items).toHaveLength(2)
  Object.assign(nested.groups[0], { "items": [] })
  for (const row of nested.groups[0].items) expect(row.total).toBe(3)
  expect(report.items).toHaveLength(2)
  Reflect.set(report, "items", [])
  for (const row of report.items) expect(row.total).toBe(3)
  expect(report.items).toHaveLength(2)
  Object.defineProperty(report, "items", { value: [] })
  for (const row of report.items) expect(row.total).toBe(3)
})

test("a const list changed before the loop", () => {
  const list = [{ id: "r1", total: 3 }]
  const ids = ["r1"]
  const drained = [{ id: "r1", total: 3 }]
  for (const row of list) expect(row.total).toBe(3)
  list.pop()
  for (const row of list) expect(row.total).toBe(3)
  ids.pop()
  expect(rows.map((row) => row.id)).toEqual(ids)
  for (const row of rows) expect(row.total).toBe(3)
  drain()
  for (const row of drained) expect(row.total).toBe(3)
  function drain() {
    drained.pop()
  }
})

test("a size that a call can write after the check", () => {
  const loaded = load()
  const key = "length"
  const either = strict ? "length" : "extra"
  const change = { ...{ length: 0 } }
  const late: { extra: number; length?: number } = { extra: 1 }
  late.length = 0
  expect(loaded).toHaveLength(2)
  Object.assign(loaded, { ...{ length: 0 } })
  for (const row of loaded) expect(row.total).toBe(3)
  expect(loaded).toHaveLength(2)
  Object.assign(loaded, { ...change })
  for (const row of loaded) expect(row.total).toBe(3)
  expect(loaded).toHaveLength(2)
  Object.assign(loaded, late)
  for (const row of loaded) expect(row.total).toBe(3)
  expect(loaded).toHaveLength(2)
  Object.assign(loaded, { [key]: 0 })
  for (const row of loaded) expect(row.total).toBe(3)
  expect(loaded).toHaveLength(2)
  Object.assign(loaded, ...[{ length: 0 }])
  for (const row of loaded) expect(row.total).toBe(3)
  expect(loaded).toHaveLength(2)
  Object.assign(loaded, strict && { length: 0 })
  for (const row of loaded) expect(row.total).toBe(3)
  expect(loaded).toHaveLength(2)
  Reflect.set(loaded, key, 0)
  for (const row of loaded) expect(row.total).toBe(3)
  expect(loaded).toHaveLength(2)
  Reflect.set(loaded, either, 0)
  for (const row of loaded) expect(row.total).toBe(3)
  expect(loaded).toHaveLength(2)
  Object.defineProperty(loaded, key, { value: 0 })
  for (const row of loaded) expect(row.total).toBe(3)
  expect(loaded).toHaveLength(2)
  Object.defineProperties(loaded, { length: { value: 0 } })
  for (const row of loaded) expect(row.total).toBe(3)
  expect(loaded).toHaveLength(2)
  Object.defineProperties(loaded, { [either]: { value: 0 } })
  for (const row of loaded) expect(row.total).toBe(3)
})

test("a member that a call can replace after the check", () => {
  const key = "items"
  expect(report.items).toHaveLength(2)
  Object.defineProperties(report, { items: { value: [] } })
  for (const row of report.items) expect(row.total).toBe(3)
  expect(report.items).toHaveLength(2)
  Reflect.set(report, key, [])
  for (const row of report.items) expect(row.total).toBe(3)
  expect(report.items).toHaveLength(2)
  Object.assign(report, { ...{ [key]: [] } })
  for (const row of report.items) expect(row.total).toBe(3)
})

test("a list changed through a method that returns it", () => {
  const loaded = load()
  const method = "splice"
  expect(loaded).toHaveLength(2)
  loaded.sort().pop()
  for (const row of loaded) expect(row.total).toBe(3)
  expect(loaded).toHaveLength(2)
  loaded.reverse().splice(0)
  for (const row of loaded) expect(row.total).toBe(3)
  expect(loaded).toHaveLength(2)
  loaded.reverse().length = 0
  for (const row of loaded) expect(row.total).toBe(3)
  expect(loaded).toHaveLength(2)
  loaded.fill(loaded[0]).copyWithin(0, 1)["sort"]()!.shift()
  for (const row of loaded) expect(row.total).toBe(3)
  expect(loaded).toHaveLength(2);
  (loaded.sort)()?.pop()
  for (const row of loaded) expect(row.total).toBe(3)
  expect(loaded).toHaveLength(2)
  loaded.sort()[method](0)
  for (const row of loaded) expect(row.total).toBe(3)
  expect(loaded).toHaveLength(2)
  Object.assign(loaded.sort(), { length: 0 })
  for (const row of loaded) expect(row.total).toBe(3)
  expect(loaded).toHaveLength(2)
  Object.assign(loaded, { extra: 1 }).pop()
  for (const row of loaded) expect(row.total).toBe(3)
  expect(loaded).toHaveLength(2)
  Array.prototype.sort.call(loaded).pop()
  for (const row of loaded) expect(row.total).toBe(3)
  expect(loaded).toHaveLength(2)
  Array.prototype.pop.call(loaded.reverse())
  for (const row of loaded) expect(row.total).toBe(3)
})

test("a member changed through a call that returns its owner", () => {
  expect(report.items).toHaveLength(2)
  Object.assign(report, { extra: [] }).items = []
  for (const row of report.items) expect(row.total).toBe(3)
  expect(report.items).toHaveLength(2)
  report.items.sort().pop()
  for (const row of report.items) expect(row.total).toBe(3)
})

test("a const list changed through a method that returns it", () => {
  const list = [{ id: "r1", total: 3 }]
  list.sort().pop()
  for (const row of list) expect(row.total).toBe(3)
})

declare function loadGroups(): Row[][]

test("an indexed list that a spread can replace after the check", () => {
  const groups = loadGroups()
  const replacement: Row[][] = [[], []]
  const pushed: Row[][] = [[]]
  pushed.push([])
  expect(groups[1]).toHaveLength(2)
  Object.assign(groups, [...replacement])
  for (const row of groups[1]) expect(row.total).toBe(3)
  expect(groups[1]).toHaveLength(2)
  Object.assign(groups, [[], ...[[]]])
  for (const row of groups[1]) expect(row.total).toBe(3)
  expect(groups[1]).toHaveLength(2)
  Object.assign(groups, [...[[]], []])
  for (const row of groups[1]) expect(row.total).toBe(3)
  expect(groups[1]).toHaveLength(2)
  Object.assign(groups, [...[...replacement]])
  for (const row of groups[1]) expect(row.total).toBe(3)
  expect(groups[1]).toHaveLength(2)
  Object.assign(groups, { ...[...replacement] })
  for (const row of groups[1]) expect(row.total).toBe(3)
  expect(groups[1]).toHaveLength(2)
  Object.assign(groups, [...loadGroups()])
  for (const row of groups[1]) expect(row.total).toBe(3)
  expect(groups[1]).toHaveLength(2)
  Object.assign(groups, [[], ...loadGroups()])
  for (const row of groups[1]) expect(row.total).toBe(3)
  expect(groups[1]).toHaveLength(2)
  Object.assign(groups, pushed)
  for (const row of groups[1]) expect(row.total).toBe(3)
  expect(groups[1]).toHaveLength(2)
  Object.assign(groups, [...pushed])
  for (const row of groups[1]) expect(row.total).toBe(3)
})

test("an indexed list replaced under a number key after the check", () => {
  const groups = loadGroups()
  expect(groups[1]).toHaveLength(2)
  Object.assign(groups, { 0x1: [] })
  for (const row of groups[1]) expect(row.total).toBe(3)
  expect(groups[1]).toHaveLength(2)
  Object.assign(groups, { 1.0: [] })
  for (const row of groups[1]) expect(row.total).toBe(3)
  expect(groups[1]).toHaveLength(2)
  Object.assign(groups, { 1e0: [] })
  for (const row of groups[1]) expect(row.total).toBe(3)
  expect(groups[1]).toHaveLength(2)
  Object.assign(groups, { 0b1: [] })
  for (const row of groups[1]) expect(row.total).toBe(3)
  expect(groups[1]).toHaveLength(2)
  Object.assign(groups, { 1n: [] })
  for (const row of groups[1]) expect(row.total).toBe(3)
  expect(groups[1]).toHaveLength(2)
  Object.assign(groups, { ...{ 0x1: [] } })
  for (const row of groups[1]) expect(row.total).toBe(3)
  expect(groups[1]).toHaveLength(2)
  Object.defineProperties(groups, { 0x1: { value: [] } })
  for (const row of groups[1]) expect(row.total).toBe(3)
})

test("a const that spreads itself", () => {
  const groups = loadGroups()
  const list: Row[][] = [...list]
  const change: object = { ...change }
  expect(groups[1]).toHaveLength(2)
  Object.assign(groups, [...list])
  for (const row of groups[1]) expect(row.total).toBe(3)
  expect(groups[1]).toHaveLength(2)
  Object.assign(groups, change)
  for (const row of groups[1]) expect(row.total).toBe(3)
})

test("an indexed list, with an earlier change to the copied list", () => {
  const groups = loadGroups()
  const one: Row[][] = [[]]
  const written: Row[][] = [[]]
  const change: { extra: number; 1?: Row[] } = { extra: 1 }
  const grown: Row[][] = [[]]
  expect(groups[1]).toHaveLength(2)
  one.push([])
  Object.assign(groups, [...one])
  for (const row of groups[1]) expect(row.total).toBe(3)
  written[1] = []
  expect(groups[1]).toHaveLength(2)
  Object.assign(groups, [...written])
  for (const row of groups[1]) expect(row.total).toBe(3)
  change[1] = []
  expect(groups[1]).toHaveLength(2)
  Object.assign(groups, change)
  for (const row of groups[1]) expect(row.total).toBe(3)
  expect(groups[1]).toHaveLength(2)
  for (const _ of rows) {
    Object.assign(groups, [...grown])
    grown.push([])
  }
  for (const row of groups[1]) expect(row.total).toBe(3)
})

test("an indexed list, with a copied list that a function changes", () => {
  const groups = loadGroups()
  const one: Row[][] = [[]]
  const two: Row[][] = [[]]
  expect(groups[1]).toHaveLength(2)
  grow()
  Object.assign(groups, [...one])
  for (const row of groups[1]) expect(row.total).toBe(3)
  expect(groups[1]).toHaveLength(2)
  const copy = () => Object.assign(groups, [...two])
  two.push([])
  copy()
  for (const row of groups[1]) expect(row.total).toBe(3)
  function grow() {
    one.push([])
  }
})

const sharedRows = [{ id: "r1", total: 3 }]

test("a shared list changed by another test", () => {
  expect(sharedRows.pop()).toBeDefined()
})

test("a list copied from an empty, a changed or an unknown one", () => {
  const none: Row[] = []
  const fixed = [{ id: "r1", total: 3 }]
  fixed.pop()
  const empty = [...none]
  const drained = [...fixed]
  const unknown = [...load()]
  const changed = [...[{ id: "r1", total: 3 }]]
  const shared = [...sharedRows]
  changed.pop()
  for (const row of empty) expect(row.total).toBe(3)
  for (const row of drained) expect(row.total).toBe(3)
  for (const row of unknown) expect(row.total).toBe(3)
  for (const row of changed) expect(row.total).toBe(3)
  for (const row of shared) expect(row.total).toBe(3)
})

test("a list written with a spread that an empty list passes", () => {
  const none: Row[] = []
  const ids = ["r1"]
  const missing = [undefined]
  ids.pop()
  expect(rows).toEqual([...none])
  expect(rows).toStrictEqual([...[]])
  expect(rows).toEqual([...load()])
  expect(rows.map((row) => row.id)).toEqual([...ids])
  expect(rows.map(() => undefined)).toEqual([...[undefined]])
  expect(rows.map(() => undefined)).toEqual([...missing, ...[,]])
  expect(rows).toEqual([...[rows[0]]])
  expect(rows).not.toEqual([...load()])
  for (const row of rows) expect(row.total).toBe(3)
})

test("a spread list that holds no filled item at the copy", () => {
  const written: (number | undefined)[] = [1]
  const filled: (number | undefined)[] = [1]
  const maybe: (number | undefined)[] = [1]
  const either: (number | undefined)[] = [undefined]
  const cleared: (number | undefined)[] = [1]
  written[0] = undefined
  expect(rows.map((x) => x)).toEqual([...written])
  for (const row of rows) expect(row).toBe(1)
  filled.fill(undefined)
  expect(rows.map((x) => x)).toEqual([...filled])
  for (const row of rows) expect(row).toBe(1)
  if (strict) maybe[0] = undefined
  expect(rows.map((x) => x)).toEqual([...maybe])
  for (const row of rows) expect(row).toBe(1)
  if (strict) either[0] = 1
  expect(rows.map((x) => x)).toEqual([...either])
  for (const row of rows) expect(row).toBe(1)
  const clear = () => {
    cleared[0] = undefined
  }
  cleared[0] = 2
  clear()
  expect(rows.map((x) => x)).toEqual([...cleared])
  for (const row of rows) expect(row).toBe(1)
})

test("a spread list emptied through a call or another write", () => {
  const assigned: (number | undefined)[] = [1]
  const keyed: (number | undefined)[] = [1]
  const removed: (number | undefined)[] = [1]
  const returned: (number | undefined)[] = [undefined, 1]
  const borrowed: (number | undefined)[] = [1]
  const own: unknown[] = [1]
  Object.assign(assigned, { 0: undefined })
  expect(rows).toEqual([...assigned])
  for (const row of rows) expect(row).toBe(1)
  Reflect.set(keyed, 0, undefined)
  expect(rows).toEqual([...keyed])
  for (const row of rows) expect(row).toBe(1)
  delete removed[0]
  expect(rows).toEqual([...removed])
  for (const row of rows) expect(row).toBe(1)
  returned.reverse()[0] = undefined
  expect(rows).toEqual([...returned])
  for (const row of rows) expect(row).toBe(1)
  Array.prototype.fill.call(borrowed, undefined)
  expect(rows).toEqual(borrowed)
  for (const row of rows) expect(row).toBe(1)
  own[0] = rows[0]
  expect(rows).toEqual([...own])
  for (const row of rows) expect(row).toBe(1)
})

test("an indexed list, with a copied list grown through a call that returns it", () => {
  const groups = loadGroups()
  const reversed: Row[][] = [[]]
  const sorted: Row[][] = [[]]
  const chained: Row[][] = [[]]
  const borrowed: Row[][] = [[]]
  const assigned: Row[][] = [[]]
  expect(groups[1]).toHaveLength(2)
  reversed.reverse()[1] = []
  Object.assign(groups, [...reversed])
  for (const row of groups[1]) expect(row.total).toBe(3)
  expect(groups[1]).toHaveLength(2)
  sorted.sort()[1] = []
  Object.assign(groups, sorted)
  for (const row of groups[1]) expect(row.total).toBe(3)
  expect(groups[1]).toHaveLength(2);
  (chained.fill([]).copyWithin(0, 0) as Row[][])[1] = []
  Object.assign(groups, { ...chained })
  for (const row of groups[1]) expect(row.total).toBe(3)
  expect(groups[1]).toHaveLength(2)
  Array.prototype.reverse.call(borrowed)[1] = []
  Object.assign(groups, [...borrowed])
  for (const row of groups[1]) expect(row.total).toBe(3)
  expect(groups[1]).toHaveLength(2)
  Object.assign(assigned.reverse(), [[], []])
  Object.assign(groups, [...assigned])
  for (const row of groups[1]) expect(row.total).toBe(3)
})

test("a list that a skipped or an undefined write leaves without a filled item", () => {
  const skipped: number[] = []
  const held: (number | undefined)[] = [undefined]
  const cleared: (number | undefined)[] = [1]
  const zero: (number | undefined)[] = [0]
  const right: number[] = []
  const nested: (number | undefined)[] = [undefined, undefined]
  const removed: number[] = [1]
  let size = 0
  skipped[0] &&= 1
  for (const row of skipped) expect(row).toBe(1)
  held[0] &&= 1
  expect(rows.map((x) => x)).toEqual([...held])
  for (const row of rows) expect(row).toBe(1)
  cleared[0] &&= undefined
  expect(rows.map((x) => x)).toEqual([...cleared])
  for (const row of rows) expect(row).toBe(1)
  zero[0] ||= undefined
  expect(rows.map((x) => x)).toEqual([...zero])
  for (const row of rows) expect(row).toBe(1)
  size &&= (right[0] = 1)
  expect(rows.map((x) => x)).toEqual([...right])
  for (const row of rows) expect(row).toBe(1)
  expect(rows.map((x) => x)).toStrictEqual([...right])
  for (const row of rows) expect(row).toBe(1);
  (right[0] as number) &&= 1
  for (const row of right) expect(row).toBe(1)
  nested[1] = nested[0] &&= 1
  expect(rows.map((x) => x)).toEqual([...nested])
  for (const row of rows) expect(row).toBe(1)
  delete removed[0]
  removed[0] &&= 1
  expect(rows.map((x) => x)).toEqual([...removed])
  for (const row of rows) expect(row).toBe(1)
})

test("a list whose only filled item a call or a delete removes", () => {
  const key = "0"
  const called = [1]
  const named = [1]
  const returned: (number | undefined)[] = [undefined, 1]
  const maybe = [1]
  const checked = [1]
  Reflect.deleteProperty(called, "0")
  expect(rows.map((x) => x)).toEqual([...called])
  for (const row of rows) expect(row).toBe(1)
  Reflect["deleteProperty"](named, key)
  expect(rows).toEqual(named)
  for (const row of rows) expect(row).toBe(1)
  Reflect.deleteProperty(returned.reverse(), 0)
  expect(rows).toEqual([...returned])
  for (const row of rows) expect(row).toBe(1)
  if (strict) Reflect.deleteProperty(maybe, 0)
  expect(rows).toEqual([...maybe])
  for (const row of rows) expect(row).toBe(1)
  expect(Reflect.deleteProperty(checked, 0)).toBe(true)
  expect(rows).toEqual([...checked])
  for (const row of rows) expect(row).toBe(1)
})

test("a list with a gap that holds no filled item", () => {
  const missing: (number | undefined)[] = []
  const removed: number[] = []
  const called: number[] = []
  const large: number[] = []
  const named: number[] = []
  const holes: number[] = []
  missing[1] = undefined
  expect(rows).toEqual([...missing])
  for (const row of rows) expect(row).toBe(1)
  removed[1] = 1
  delete removed[1]
  expect(rows).toEqual([...removed])
  for (const row of rows) expect(row).toBe(1)
  called[3] = 1
  Reflect.deleteProperty(called, 3)
  expect(rows).toEqual([...called])
  for (const row of rows) expect(row).toBe(1)
  large[1_000_000] = 1
  large.reverse()[0] = undefined as never
  expect(rows).toEqual(large)
  for (const row of rows) expect(row).toBe(1)
  named[4294967295] = 1
  for (const row of named) expect(row).toBe(1)
  Object.assign(holes, [,])
  for (const row of holes) expect(row).toBe(1)
})

test("a list that a logical assignment can replace after the check", () => {
  let loaded = load()
  const sized = load()
  expect(loaded).toHaveLength(2)
  loaded &&= []
  for (const row of loaded) expect(row.total).toBe(3)
  expect(sized).toHaveLength(2)
  sized.length &&= 0
  for (const row of sized) expect(row.total).toBe(3)
  expect(report.items).toHaveLength(2)
  report.items &&= []
  for (const row of report.items) expect(row.total).toBe(3)
})

test("a member or its owner deleted after the check and then filled again", () => {
  const current: { items?: Row[]; extra?: Row[] } = { items: load() }
  const groups: Row[][] = loadGroups()
  const key = strict ? "items" : "extra"
  expect(current.items).toHaveLength(2)
  delete current.items
  current.items ??= []
  for (const row of current.items) expect(row.total).toBe(3)
  expect(current.items).toHaveLength(2)
  Reflect.deleteProperty(current, "items")
  current.items ||= []
  for (const row of current.items) expect(row.total).toBe(3)
  expect(current.items).toHaveLength(2)
  if (strict) delete (current["items"] as unknown)
  current.items ??= []
  for (const row of current.items) expect(row.total).toBe(3)
  expect(current.items).toHaveLength(2)
  delete current[key]
  current.items ??= []
  for (const row of current.items) expect(row.total).toBe(3)
  expect(groups[0]).toHaveLength(2)
  delete groups[0]
  groups[0] ??= []
  for (const row of groups[0]) expect(row.total).toBe(3)
  expect(groups[0]).toHaveLength(2)
  Reflect.deleteProperty(groups, 0)
  groups[0] ??= []
  for (const row of groups[0]) expect(row.total).toBe(3)
  expect(groups[0]).toHaveLength(2)
  groups.length = 0
  groups[0] ??= []
  for (const row of groups[0]) expect(row.total).toBe(3)
  expect(nested.groups[0].items).toHaveLength(2)
  delete nested.groups[0]
  nested.groups[0] ??= { items: [] }
  for (const row of nested.groups[0].items) expect(row.total).toBe(3)
})

test("a list that Reflect.set leaves alone, because another object gets the value", () => {
  const written: number[] = []
  const inline: number[] = []
  const refused: number[] = []
  const frozen: number[] = []
  const either: number[] = []
  const copied: (number | undefined)[] = [undefined]
  const other: number[] = []
  Reflect.set(written, "0", 1, other)
  for (const row of written) expect(row).toBe(1)
  Reflect.set(inline, 0, 1, {})
  for (const row of inline) expect(row).toBe(1)
  Reflect.set({ set 0(_value: number) {} }, "0", 1, refused)
  for (const row of refused) expect(row).toBe(1)
  Object.freeze(frozen)
  Reflect.set([], "0", 1, frozen)
  for (const row of frozen) expect(row).toBe(1)
  Reflect.set(either, "0", 1, strict ? either : other)
  for (const row of either) expect(row).toBe(1)
  Reflect.set(copied, "0", 1, other)
  expect(rows).toEqual([...copied])
  for (const row of rows) expect(row).toBe(1)
})

test("a list that Reflect.set changes as the object that gets the value", () => {
  const loaded = load()
  const alias = loaded
  const groups = loadGroups()
  const change: { extra: number; 1?: Row[] } = { extra: 1 }
  const removed: (number | undefined)[] = [1]
  expect(loaded).toHaveLength(2)
  Reflect.set({}, "length", 0, loaded)
  for (const row of loaded) expect(row.total).toBe(3)
  expect(loaded).toHaveLength(2)
  Reflect["set"]([], "length", 0, (loaded as Row[]))
  for (const row of loaded) expect(row.total).toBe(3)
  expect(loaded).toHaveLength(2)
  Reflect.set(loaded, "length", 0, loaded)
  for (const row of loaded) expect(row.total).toBe(3)
  expect(loaded).toHaveLength(2)
  Reflect.set(loaded, "length", 0, alias)
  for (const row of loaded) expect(row.total).toBe(3)
  expect(loaded).toHaveLength(2)
  Reflect.set({}, "length", 0, loaded.reverse())
  for (const row of loaded) expect(row.total).toBe(3)
  expect(report.items).toHaveLength(2)
  Reflect.set({}, "items", [], report)
  for (const row of report.items) expect(row.total).toBe(3)
  expect(groups[1]).toHaveLength(2)
  Reflect.set({}, "1", [], change)
  Object.assign(groups, change)
  for (const row of groups[1]) expect(row.total).toBe(3)
  Reflect.set({}, "0", undefined, removed)
  expect(rows).toEqual([...removed])
  for (const row of rows) expect(row).toBe(1)
})

declare function loadChange(): [PropertyKey, unknown]

test("a list changed after the check by a call with spread arguments", () => {
  const loaded = load()
  const groups = loadGroups()
  const change = ["length", 0] as const
  expect(loaded).toHaveLength(2)
  Reflect.set({}, ...(["length", 0] as const), loaded)
  for (const row of loaded) expect(row.total).toBe(3)
  expect(loaded).toHaveLength(2)
  Reflect.set({}, "length", ...[0, loaded])
  for (const row of loaded) expect(row.total).toBe(3)
  expect(loaded).toHaveLength(2)
  Reflect.set(...([loaded, ...["length", 0]] as const))
  for (const row of loaded) expect(row.total).toBe(3)
  expect(loaded).toHaveLength(2)
  Reflect.set({}, ...change, loaded)
  for (const row of loaded) expect(row.total).toBe(3)
  expect(loaded).toHaveLength(2)
  Reflect.set({}, ...loadChange(), loaded)
  for (const row of loaded) expect(row.total).toBe(3)
  expect(loaded).toHaveLength(2)
  Array.prototype.splice.call(...([loaded, 0] as const))
  for (const row of loaded) expect(row.total).toBe(3)
  expect(loaded).toHaveLength(2)
  Object.assign(...([loaded, { length: 0 }] as const))
  for (const row of loaded) expect(row.total).toBe(3)
  expect(report.items).toHaveLength(2)
  Reflect.set({}, ...(["items", []] as const), report)
  for (const row of report.items) expect(row.total).toBe(3)
  expect(groups[0]).toHaveLength(2)
  Reflect.deleteProperty(...([groups, 0] as const))
  groups[0] ??= []
  for (const row of groups[0]) expect(row.total).toBe(3)
})

test("a list that a spread call leaves alone, because another object gets the value", () => {
  const written: number[] = []
  const other: number[] = []
  const hidden: number[] = []
  Reflect.set(written, ...(["0", 1] as const), other)
  for (const row of written) expect(row).toBe(1)
  Reflect.set(hidden, "0", 1, ...loadChange())
  for (const row of hidden) expect(row).toBe(1)
})

test("a list that Reflect.defineProperty cannot fill", () => {
  const frozen: number[] = []
  const sealed: number[] = []
  const closed: number[] = []
  const inline: number[] = []
  const spread: number[] = []
  const reversed: number[] = []
  const maybe: number[] = []
  Object.freeze(frozen)
  Reflect.defineProperty(frozen, "0", { value: 1 })
  for (const row of frozen) expect(row).toBe(1)
  Object.seal(sealed)
  Reflect["defineProperty"](sealed, 0, { value: 1 })
  for (const row of sealed) expect(row).toBe(1)
  Reflect.preventExtensions(closed)
  Reflect.defineProperty(closed, "0", { value: 1 })
  for (const row of closed) expect(row).toBe(1)
  Reflect.defineProperty(Object.freeze(inline), "0", { value: 1 })
  for (const row of inline) expect(row).toBe(1)
  Object.freeze(...([spread] as const))
  Reflect.defineProperty(...([spread, "0", { value: 1 }] as const))
  for (const row of spread) expect(row).toBe(1)
  Object.freeze(reversed)
  Reflect.defineProperty(reversed.reverse(), "0", { value: 1 })
  for (const row of reversed) expect(row).toBe(1)
  if (strict) Object.freeze(maybe)
  Reflect.defineProperty(maybe, "0", { value: 1 })
  for (const row of maybe) expect(row).toBe(1)
})

test("a list with a locked item that a Reflect call cannot change", () => {
  const defined: (number | undefined)[] = []
  const kept = [1]
  Object.defineProperty(defined, "0", { value: undefined })
  Reflect.defineProperty(defined, "0", { value: 1 })
  expect(rows).toEqual([...defined])
  for (const row of rows) expect(row).toBe(1)
  Object.freeze(kept)
  Reflect.deleteProperty(kept, "0")
  expect(rows).not.toEqual([...kept])
  for (const row of rows) expect(row).toBe(1)
})
