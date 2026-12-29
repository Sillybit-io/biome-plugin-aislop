import { expect, test } from "bun:test"

type Row = { id: string; total: number }
declare const rows: Row[]
declare const report: { items: Row[]; extra: Row[] }
declare const ids: Set<string>
declare function load(): Row[]
const rowCount = 2
const rowIds = ["r1", "r2"]

test("an exact count", () => {
  expect(rows.length).toBe(2)
  for (const row of rows) expect(row.total).toBe(3)
})

test("an exact count with a message, through toHaveLength", () => {
  expect(report.items, "both rows").toHaveLength(rowCount)
  for (const { total } of report.items) expect(total).toBe(3)
})

test("an exact size of a set", () => {
  expect(ids.size).toEqual(2)
  for (const id of ids) expect(id).toMatch(/^r/)
})

test("a length bound", () => {
  expect(rows.length).toBeGreaterThan(0)
  for (const row of rows) expect(row.total).toBe(3)
})

test("an inclusive length bound", () => {
  expect(report.items!.length).toBeGreaterThanOrEqual(1)
  for (const row of report["items"]) expect(row.total).toBe(3)
})

test("a filled list of projected items", () => {
  expect(rows.map((row) => row.id)).toEqual(["r1", "r2"])
  for (const row of rows) expect(row.total).toBe(3)
})

test("a filled list saved in a const", () => {
  expect(rows.map((row) => row.id)).toStrictEqual(rowIds)
  for (const row of rows) expect(row.total).toBe(3)
})

test("a member of the projected items", () => {
  expect(rows.map(({ id }) => id)).toContain("r1")
  for (const row of rows) expect(row.total).toBe(3)
})

test("a member of the items", () => {
  expect(rows).toContainEqual({ id: "r1", total: 3 })
  for (const row of rows) expect(row.total).toBe(3)
})

test("a negated empty list", () => {
  expect(rows).not.toEqual([])
  for (const row of rows) expect(row.total).toBe(3)
})

test("one check for two loops, with other statements between", () => {
  const loaded = load()
  expect(loaded).toHaveLength(2)
  loaded.sort((left, right) => left.total - right.total)
  report.extra = []
  const other = () => {
    const loaded: Row[] = []
    loaded.push({ id: "r3", total: 3 })
    return loaded
  }
  expect(other()).toHaveLength(1)
  for (const row of loaded) expect(row.total).toBe(3)
  for (const row of loaded) expect(row.id).toMatch(/^r/)
})

test("a new check after a change", () => {
  const loaded = load()
  loaded.pop()
  expect(loaded).toHaveLength(1)
  for (const row of loaded) expect(row.total).toBe(3)
})

test("a size read with a bracket key", () => {
  expect(rows["length"]).toBe(2)
  for (const row of rows) expect(row.total).toBe(3)
  expect(ids[`size`]).toBeGreaterThan(0)
  for (const id of ids) expect(id).toMatch(/^r/)
  expect(report.items["map"]((row) => row.id)["length"]).toBe(2)
  for (const row of report.items) expect(row.total).toBe(3)
})

test("another key written after the check", () => {
  expect(report.items).toHaveLength(2)
  report["extra"] = []
  report.items[0] = { id: "r3", total: 3 }
  for (const row of report.items) expect(row.total).toBe(3)
})

declare const nested: { groups: { items: Row[] }[] }

test("another key written with an escape after the check", () => {
  expect(report.items).toHaveLength(2)
  report["e\x78tra"] = []
  for (const row of report["\u{69}tems"]) expect(row.total).toBe(3)
})

test("a list at a fixed index", () => {
  expect(nested.groups[0].items).toHaveLength(2)
  nested.groups[1] = { items: [] }
  for (const row of nested.groups["0"].items) expect(row.total).toBe(3)
})

test("an awaited count", async () => {
  await expect(rows).toHaveLength(2)
  for (const row of rows) expect(row.total).toBe(3)
})

test("a filled list projected through a grouped map", () => {
  expect((rows.map)((row) => row.id)).toEqual(["r1", "r2"])
  for (const row of rows) expect(row.total).toBe(3)
})

test("a grouped count", async () => {
  const [first, second] = [load(), load()];
  (expect(rows)).toHaveLength(2)
  for (const row of rows) expect(row.total).toBe(3);
  ((expect)(first).toHaveLength)(2)
  for (const row of first) expect(row.total).toBe(3)
  await (expect(second.length) as ReturnType<typeof expect>)["toBe"]((2))
  for (const row of second) expect(row.total).toBe(3)
})

test("a list at a grouped index, with other changes after the check", () => {
  const index = nested.groups.length - 1
  expect(nested.groups[(0)].items).toHaveLength(2)
  nested.groups[(1)].items = []
  nested.groups[index].items[0] = { id: "r3", total: 3 }
  nested.groups[index].items.slice(1)
  for (const row of nested.groups[0].items) expect(row.total).toBe(3)
})

test("a list with an item that an empty list lacks", () => {
  const notes: (string | null | undefined)[] = rows.map(() => undefined)
  expect(notes).toStrictEqual([undefined])
  for (const note of notes) expect(note).toBeUndefined()
  const labels: (string | null | undefined)[] = rows.map(() => null)
  expect(labels).toEqual([undefined, null])
  for (const label of labels) expect(label).not.toBe("")
})

test("a borrowed method that changes another list or nothing", () => {
  const [loaded, other] = [load(), load()]
  expect(loaded).toHaveLength(2)
  loaded.splice.call(other, 0)
  Array.prototype.push.apply(other, loaded)
  loaded.slice.call(loaded, 1)
  for (const row of loaded) expect(row.total).toBe(3)
})

test("a list compared with its own items in a way that an empty list fails", () => {
  const [strict, member, mixed, read, other] = [load(), load(), load(), load(), load()]
  expect(strict).toStrictEqual([strict[0]])
  for (const row of strict) expect(row.total).toBe(3)
  expect(member).toContainEqual(member[0])
  for (const row of member) expect(row.total).toBe(3)
  expect(mixed).toEqual([mixed[0], { id: "r2", total: 3 }])
  for (const row of mixed) expect(row.total).toBe(3)
  expect(read.map((row) => row.id)).toEqual([read[0].id])
  for (const row of read) expect(row.total).toBe(3)
  expect(other).toEqual([read[0]])
  for (const row of other) expect(row.total).toBe(3)
})

test("another key or another object written through a call after the check", () => {
  const change = { extra: [] }
  expect(report.items).toHaveLength(2)
  Object.assign(report, { extra: [] }, change)
  Object.assign({}, report, { items: [] })
  Reflect.set(report, "extra", [])
  for (const row of report.items) expect(row.total).toBe(3)
})

test("a list of expected ids changed after the check", () => {
  const ids = ["r1"]
  expect(rows.map((row) => row.id)).toEqual(ids)
  ids.pop()
  for (const row of rows) expect(row.total).toBe(3)
})

test("another key written through a call with a const, a spread or a list", () => {
  const key = "extra"
  const change = { extra: 1 }
  expect(change.extra).toBe(1)
  expect(rows).toHaveLength(2)
  Object.assign(rows, { ...{ extra: 1 } }, { ...change }, change)
  for (const row of rows) expect(row.total).toBe(3)
  expect(rows).toHaveLength(2)
  Object.assign(rows, { [key]: 1 }, [rows[1], rows[0]])
  for (const row of rows) expect(row.total).toBe(3)
  expect(rows).toHaveLength(2)
  Reflect.set(rows, key, 1)
  for (const row of rows) expect(row.total).toBe(3)
  expect(rows).toHaveLength(2)
  Object.defineProperty(rows, key, { value: 1 })
  for (const row of rows) expect(row.total).toBe(3)
  expect(rows).toHaveLength(2)
  Object.defineProperties(rows, { extra: { value: 1 } })
  for (const row of rows) expect(row.total).toBe(3)
  expect(rows).toHaveLength(2)
  Object.defineProperties({}, { length: { value: 0 } })
  for (const row of rows) expect(row.total).toBe(3)
})

test("a list only reordered, or a copy of it changed", () => {
  const loaded = load()
  expect(loaded).toHaveLength(2)
  loaded.sort()
  for (const row of loaded) expect(row.total).toBe(3)
  expect(loaded).toHaveLength(2)
  loaded.reverse().fill(loaded[0])
  for (const row of loaded) expect(row.total).toBe(3)
  expect(loaded).toHaveLength(2)
  loaded.slice().pop()
  for (const row of loaded) expect(row.total).toBe(3)
  expect(loaded).toHaveLength(2)
  loaded.sort().slice().pop()
  for (const row of loaded) expect(row.total).toBe(3)
  expect(loaded).toHaveLength(2)
  loaded.toSorted().length = 0
  for (const row of loaded) expect(row.total).toBe(3)
  expect(loaded).toHaveLength(2)
  loaded.sort().map((row) => row.id).splice(0)
  for (const row of loaded) expect(row.total).toBe(3)
  expect(loaded).toHaveLength(2)
  Object.assign({}, loaded.sort()).length = 0
  for (const row of loaded) expect(row.total).toBe(3)
  expect(loaded).toHaveLength(2)
  Array.prototype.slice.call(loaded).pop()
  for (const row of loaded) expect(row.total).toBe(3)
  expect(loaded).toHaveLength(2)
  Object.assign(loaded, { extra: 1 }).slice().pop()
  for (const row of loaded) expect(row.total).toBe(3)
})

declare function loadGroups(): Row[][]

test("an indexed list that a list of another width leaves alone", () => {
  const groups = loadGroups()
  const one: Row[][] = [[]]
  const none: Row[][] = []
  expect(groups[1]).toHaveLength(2)
  Object.assign(groups, [[]])
  for (const row of groups[1]) expect(row.total).toBe(3)
  expect(groups[1]).toHaveLength(2)
  Object.assign(groups, [...one])
  for (const row of groups[1]) expect(row.total).toBe(3)
  expect(groups[1]).toHaveLength(2)
  Object.assign(groups, [...none, []])
  for (const row of groups[1]) expect(row.total).toBe(3)
  expect(groups[1]).toHaveLength(2)
  Object.assign(groups, [...[...one]])
  for (const row of groups[1]) expect(row.total).toBe(3)
  expect(groups[1]).toHaveLength(2)
  Object.assign(groups, { ...[...one] })
  for (const row of groups[1]) expect(row.total).toBe(3)
  expect(rows).toHaveLength(2)
  Object.assign(rows, [...load()])
  for (const row of rows) expect(row.total).toBe(3)
})

test("an indexed list next to another key that reads like its number", () => {
  const groups = loadGroups()
  expect(groups[1]).toHaveLength(2)
  Object.assign(groups, { "0x1": [] })
  for (const row of groups[1]) expect(row.total).toBe(3)
  expect(groups[1]).toHaveLength(2)
  Object.assign(groups, { "1.0": [] })
  for (const row of groups[1]) expect(row.total).toBe(3)
  expect(groups[1]).toHaveLength(2)
  Object.assign(groups, { ["0x1"]: [] })
  for (const row of groups[1]) expect(row.total).toBe(3)
  expect(groups[1]).toHaveLength(2)
  Object.assign(groups, { 0x0: [], 1.5: [], 0x10: [] })
  for (const row of groups[1]) expect(row.total).toBe(3)
})

test("an indexed list, with a later change to the copied list", () => {
  const groups = loadGroups()
  const one: Row[][] = [[]]
  const change: { extra: number; 1?: Row[] } = { extra: 1 }
  const copy = [...one]
  const twice = [...copy]
  one[0] = []
  change.extra = 2
  expect(groups[1]).toHaveLength(2)
  Object.assign(groups, [...one])
  for (const row of groups[1]) expect(row.total).toBe(3)
  expect(groups[1]).toHaveLength(2)
  Object.assign(groups, change)
  for (const row of groups[1]) expect(row.total).toBe(3)
  expect(groups[1]).toHaveLength(2)
  if (groups.length > 2) {
    Object.assign(groups, { ...one })
    one.push([])
  }
  for (const row of groups[1]) expect(row.total).toBe(3)
  expect(groups[1]).toHaveLength(2)
  Object.assign(groups, [...twice])
  for (const row of groups[1]) expect(row.total).toBe(3)
  one.push([])
  one[1] = []
  change[1] = []
  copy.push([])
})

const fixedRows = [{ id: "r1", total: 3 }]
const copiedRows = [...fixedRows]

test("a list copied from a fixed one", () => {
  const fixed = [{ id: "r1", total: 3 }]
  const copy = [...fixed]
  const nested = [...load(), ...[...copy]]
  const literal = [...[{ id: "r1", total: 3 }]] as const
  fixed.pop()
  for (const row of copy) expect(row.total).toBe(3)
  for (const row of nested) expect(row.total).toBe(3)
  for (const row of literal) expect(row.total).toBe(3)
  for (const row of copiedRows) expect(row.total).toBe(3)
  copy.pop()
})

test("a filled list written with a spread", () => {
  const [first, second, third, fourth, fifth] = [load(), load(), load(), load(), load()]
  const ids = ["r1"]
  const none: Row[] = []
  expect(first.map((row) => row.id)).toEqual([...ids])
  for (const row of first) expect(row.total).toBe(3)
  expect(second).toStrictEqual([...[{ id: "r1", total: 3 }]])
  for (const row of second) expect(row.total).toBe(3)
  expect(third.map((row) => row.id)).toEqual([...load().map((row) => row.id), ...ids])
  for (const row of third) expect(row.total).toBe(3)
  expect(fourth.map(() => undefined)).toStrictEqual([...[undefined]])
  for (const row of fourth) expect(row.total).toBe(3)
  expect(fifth).not.toEqual([...none])
  for (const row of fifth) expect(row.total).toBe(3)
  ids.pop()
  none.push({ id: "r1", total: 3 })
})

declare function loadNumbers(): number[]
const sharedIds: (number | undefined)[] = [1]

test("a spread list that holds a filled item at the copy", () => {
  const [first, second, third, fourth, fifth, sixth] = Array.from({ length: 6 }, loadNumbers)
  const written: (number | undefined)[] = [undefined]
  const filled: (number | undefined)[] = [undefined]
  const partly: (number | undefined)[] = [1, 2]
  const later: (number | undefined)[] = [1]
  const strict: (number | undefined)[] = [1]
  const sorted: (number | undefined)[] = [undefined, 1]
  written[0] = 1
  expect(first.map((x) => x)).toEqual([...written])
  for (const row of first) expect(row).toBe(1)
  filled.fill(1)
  expect(second.map((x) => x)).toEqual([...filled])
  for (const row of second) expect(row).toBe(1)
  partly[0] = undefined
  expect(third.map((x) => x)).toEqual([...partly])
  for (const row of third) expect(row).toBe(1)
  expect(fourth.map((x) => x)).toEqual([...later])
  later[0] = undefined
  for (const row of fourth) expect(row).toBe(1)
  strict[0] = undefined
  expect(fifth.map((x) => x)).toStrictEqual([...strict])
  for (const row of fifth) expect(row).toBe(1)
  sorted.sort()
  sorted[1] = undefined
  expect(sixth.map((x) => x)).toEqual([...sorted])
  for (const row of sixth) expect(row).toBe(1)
})

test("a list filled again through a call or another write", () => {
  const [first, second, third, fourth, fifth, sixth] = Array.from({ length: 6 }, loadNumbers)
  const assigned: (number | undefined)[] = [undefined]
  const keyed: (number | undefined)[] = [undefined]
  const reset: (number | undefined)[] = [undefined]
  const returned: (number | undefined)[] = [undefined, undefined]
  const grown: (number | undefined)[] = []
  Object.assign(assigned, [1])
  expect(first).toEqual(assigned)
  for (const row of first) expect(row).toBe(1)
  Reflect.set(keyed, 0, 1)
  expect(second).toEqual([...keyed])
  for (const row of second) expect(row).toBe(1)
  reset[0] ??= 1
  expect(third).toEqual([...reset])
  for (const row of third) expect(row).toBe(1)
  returned.reverse()[1] = 1
  expect(fourth).toEqual([...returned])
  for (const row of fourth) expect(row).toBe(1)
  grown[0] = 1
  expect(fifth).toEqual([...grown])
  for (const row of fifth) expect(row).toBe(1)
  expect(sixth).toEqual([...sharedIds])
  for (const row of sixth) expect(row).toBe(1)
})

test("an indexed list next to a reordered list or a changed copy", () => {
  const groups = loadGroups()
  const one: Row[][] = [[]]
  expect(groups[1]).toHaveLength(2)
  one.slice()[1] = []
  one.toReversed()[1] = []
  Array.prototype.slice.call(one)[1] = []
  Object.assign(groups, [...one])
  for (const row of groups[1]) expect(row.total).toBe(3)
  expect(groups[1]).toHaveLength(2)
  one.reverse()
  one.sort()
  one.reverse()[0] = []
  Object.assign(groups, [...one])
  for (const row of groups[1]) expect(row.total).toBe(3)
})

test("a list that keeps or gets a filled item through a logical assignment", () => {
  const [first, second, third, fourth, fifth, sixth] = Array.from({ length: 6 }, loadNumbers)
  const added: number[] = []
  const kept: (number | undefined)[] = [1]
  const truthy: (number | undefined)[] = [1]
  const empty: (number | null | undefined)[] = [null]
  const changed: (number | undefined)[] = [1]
  const other: (number | undefined)[] = [1]
  let size = first.length
  added[0] ??= 1
  for (const row of added) expect(row).toBe(1)
  expect(first.map((x) => x)).toEqual([...added])
  for (const row of first) expect(row).toBe(1)
  kept[0] ??= undefined
  expect(second.map((x) => x)).toEqual([...kept])
  for (const row of second) expect(row).toBe(1)
  truthy[0] ||= undefined
  expect(third.map((x) => x)).toEqual([...truthy])
  for (const row of third) expect(row).toBe(1)
  empty[0] &&= undefined as never
  expect(fourth.map((x) => x)).toEqual([...empty])
  for (const row of fourth) expect(row).toBe(1)
  changed[0] &&= 2
  expect(fifth.map((x) => x)).toEqual([...changed])
  for (const row of fifth) expect(row).toBe(1)
  size &&= (other[0] = 2)
  expect(sixth.map((x) => x)).toEqual([...other])
  for (const row of sixth) expect(row).toBe(1)
})

test("a list that keeps its length or another item after a delete", () => {
  const [first, second, third, fourth, fifth] = Array.from({ length: 5 }, loadNumbers)
  const removed = [1]
  const called = [1]
  const partly = [1, 2]
  const beyond = [1]
  const copied = [1]
  delete removed[0]
  for (const row of removed) expect(row).toBeUndefined()
  expect(first).toStrictEqual([...removed])
  for (const row of first) expect(row).toBe(1)
  Reflect.deleteProperty(called, "0")
  expect(second).toStrictEqual([...called])
  for (const row of second) expect(row).toBe(1)
  Reflect.deleteProperty(partly, "0")
  expect(third).toEqual([...partly])
  for (const row of third) expect(row).toBe(1)
  Reflect.deleteProperty(beyond, 1)
  expect(fourth).toEqual([...beyond])
  for (const row of fourth) expect(row).toBe(1)
  Object.assign(copied, removed)
  expect(fifth).toEqual([...copied])
  for (const row of fifth) expect(row).toBe(1)
})

test("a list with a filled item behind a gap", () => {
  const [first, second, third, fourth, fifth, sixth] = Array.from({ length: 6 }, loadNumbers)
  const spaced: number[] = []
  const large: number[] = []
  const strict: (number | undefined)[] = []
  const partly: number[] = []
  const called: number[] = []
  const defined: number[] = []
  spaced[1] = 1
  for (const row of spaced) expect(row).not.toBe(2)
  expect(first.map((x) => x)).toEqual([...spaced])
  for (const row of first) expect(row).toBe(1)
  large[4_000_000_000] = 1
  large.reverse()
  expect(second).toEqual(large)
  for (const row of second) expect(row).toBe(1)
  strict[1] = undefined
  expect(third).toStrictEqual([...strict])
  for (const row of third) expect(row).toBe(1)
  partly[1] = 1
  partly[3] = 1
  delete partly[3]
  expect(fourth).toEqual([...partly])
  for (const row of fourth) expect(row).toBe(1)
  Reflect.set(called, 2, 1)
  expect(fifth).toEqual([...called])
  for (const row of fifth) expect(row).toBe(1)
  Object.defineProperty(defined, 1, { value: 1 })
  expect(sixth).toEqual([...defined])
  for (const row of sixth) expect(row).toBe(1)
})

test("a list that a logical assignment leaves alone after the check", () => {
  let loaded = load()
  expect(loaded).toHaveLength(2)
  loaded ??= []
  loaded ||= []
  loaded.length ??= 0
  for (const row of loaded) expect(row.total).toBe(3)
  expect(report.items).toHaveLength(2)
  report.items ??= []
  report["items"] ||= []
  for (const row of report.items) expect(row.total).toBe(3)
})

test("a list that stays after a delete of something else", () => {
  const current: { items?: Row[]; extra?: Row[] } = { items: load() }
  const groups = loadGroups()
  expect(current.items).toHaveLength(2)
  delete current.extra
  Reflect.deleteProperty(current, "extra")
  current.items ??= []
  for (const row of current.items) expect(row.total).toBe(3)
  expect(groups[0]).toHaveLength(2)
  delete groups[1]
  Reflect.deleteProperty(groups, 1)
  groups.length ??= 0
  groups[0] ??= []
  for (const row of groups[0]) expect(row.total).toBe(3)
  delete current.items
  current.items = load()
  expect(current.items).toHaveLength(2)
  for (const row of current.items) expect(row.total).toBe(3)
})

test("a list that Reflect.set leaves alone after the check", () => {
  const loaded = load()
  const other = load()
  expect(loaded).toHaveLength(2)
  Reflect.set(loaded, "length", 0, {})
  Reflect.set(loaded, "length", 0, other)
  Reflect.set({}, "extra", 0, loaded)
  for (const row of loaded) expect(row.total).toBe(3)
  expect(report.items).toHaveLength(2)
  Reflect.set(report, "items", [], {})
  Reflect.set(report.items, "length", 0, report.extra)
  Reflect.set({}, "extra", [], report)
  for (const row of report.items) expect(row.total).toBe(3)
})

test("a list that Reflect.set fills", () => {
  const plain: number[] = []
  const same: number[] = []
  const received: number[] = []
  const passed: number[] = []
  const kept: (number | undefined)[] = [1]
  const other: number[] = []
  Reflect.set(plain, "0", 1)
  for (const row of plain) expect(row).toBe(1)
  Reflect.set(same, "0", 1, same)
  for (const row of same) expect(row).toBe(1)
  Reflect.set({}, "0", 1, received)
  for (const row of received) expect(row).toBe(1)
  Reflect.set(other, "0", 1, passed)
  for (const row of passed) expect(row).toBe(1)
  Reflect.set(kept, "0", undefined, other)
  expect(rows).toEqual([...kept])
  for (const row of rows) expect(row).toBe(1)
})

test("a list that a call with spread arguments leaves alone after the check", () => {
  const loaded = load()
  const other = load()
  const change = ["extra", 0] as const
  expect(loaded).toHaveLength(2)
  Reflect.set({}, ...(["length", 0] as const), other)
  Reflect.set(...([loaded, "length", 0, other] as const))
  Reflect.set({}, ...(["extra", 0] as const), loaded)
  Reflect.set({}, ...change, loaded)
  Reflect.set(report, ...(["extra"] as const), loaded)
  Object.assign(...([other, { length: 0 }] as const))
  Array.prototype.splice.call(...([other, 0] as const))
  for (const row of loaded) expect(row.total).toBe(3)
})

test("a list that a call with spread arguments fills", () => {
  const plain: number[] = []
  const received: number[] = []
  const defined: number[] = []
  Reflect.set(...([plain, "0", 1] as const))
  for (const row of plain) expect(row).toBe(1)
  Reflect.set({}, ...(["0", 1] as const), received)
  for (const row of received) expect(row).toBe(1)
  Reflect.defineProperty(defined, ...(["0", { value: 1 }] as const))
  for (const row of defined) expect(row).toBe(1)
})

test("a list that Reflect.defineProperty fills", () => {
  const plain: number[] = []
  const later: number[] = []
  const next: number[] = []
  const thrown: number[] = []
  const other: number[] = []
  Object.freeze(other)
  Reflect.defineProperty(plain, "0", { value: 1 })
  for (const row of plain) expect(row).toBe(1)
  Reflect.defineProperty(later, "0", { value: 1 })
  Object.freeze(later)
  for (const row of later) expect(row).toBe(1)
  Reflect.defineProperty(next, "0", { value: undefined })
  Reflect.defineProperty(next, "1", { value: 1 })
  expect(rows).toEqual([...next])
  for (const row of rows) expect(row).toBe(1)
  Object.defineProperty(thrown, "0", { value: 1 })
  for (const row of thrown) expect(row).toBe(1)
})
