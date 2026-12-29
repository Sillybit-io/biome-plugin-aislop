/** A `hole` is an index without an item. A copy of the keys can leave out a `hidden` item. */
type Value = "hole" | "undefined" | "null" | "falsy" | "truthy" | "hidden"
/** Every value that one item can have, and whether it can be hidden. */
export type Item = readonly Value[]
/** What a change makes of one item; a `hole` afterwards means that nothing was written. */
export type ItemChange = (before: Item) => Item
/** Neighbors with the same values, so that a gap of any width stays one entry. */
type Run = { item: Item; count: number }
/** The items that a list surely has room for. */
export type Items = {
  runs: readonly Run[]
  /** The list can be longer. */
  isOpen: boolean
  /** Each item is at its own index; without it, only the number of filled items counts. */
  isPlaced: boolean
}

const values: Item = ["hole", "undefined", "null", "falsy", "truthy", "hidden"]
export const hole: Item = ["hole"]
/** Any value that `toEqual` tells apart from no item. */
export const someValue: Item = ["null", "falsy", "truthy"]
export const anyValue: Item = ["undefined", ...someValue]
const filledItem: Item = [...someValue, "hidden"]
/** The values on which a logical assignment writes. */
const writtenOn = new Map<string, Item>([
  ["&&=", ["truthy"]],
  ["||=", ["hole", "undefined", "null", "falsy"]],
  ["??=", ["hole", "undefined", "null"]],
])
export const unknownItems: Items = { runs: [], isOpen: true, isPlaced: false }
const mostRounds = 50
const mostIndexes = 200

function either(...items: readonly Item[]): Item {
  return values.filter((value) => items.some((item) => item.includes(value)))
}

function isFilled(item: Item): boolean {
  return !item.includes("hole") && !item.includes("undefined")
}

function isMissing(item: Item): boolean {
  return !item.some((value) => someValue.includes(value))
}

function joinRuns(runs: readonly Run[]): Run[] {
  const joined: Run[] = []
  for (const run of runs) {
    const last = joined.at(-1)
    if (run.count <= 0) continue
    if (last?.item.join() === run.item.join()) {
      joined[joined.length - 1] = { ...last, count: last.count + run.count }
    } else {
      joined.push(run)
    }
  }
  return joined
}

function mapRuns({ runs }: Items, change: ItemChange): Run[] {
  return joinRuns(runs.map(({ item, count }) => ({ item: change(item), count })))
}

function cutRuns(runs: readonly Run[], start: number, end = Number.POSITIVE_INFINITY): Run[] {
  let offset = 0
  const cut = runs.map(({ item, count }) => {
    const first = Math.max(start, offset)
    offset += Math.max(count, 0)
    return { item, count: Math.min(end, offset) - first }
  })
  return cut.filter(({ count }) => count > 0)
}

function widthOf(runs: readonly Run[]): number {
  return runs.reduce((width, { count }) => width + count, 0)
}

/** The least length of the list. */
export function lengthOf({ runs }: Items): number {
  return widthOf(runs)
}

export function countFilled({ runs }: Items): number {
  return widthOf(runs.filter(({ item }) => isFilled(item)))
}

/** True when `toEqual` surely reads the list as an empty one, as it does `[undefined]`. */
export function isLikeEmpty({ runs, isOpen }: Items): boolean {
  return !isOpen && runs.every(({ item }) => isMissing(item))
}

/** True when the list can have its own item at `index`. */
export function canHaveItem(items: Items, index: number): boolean {
  if (index >= lengthOf(items)) return items.isOpen
  const [run] = cutRuns(items.runs, index, index + 1)
  return !items.isPlaced || run?.item.join() !== hole.join()
}

/** A list as long as `items`, of which only the number of filled items is known. */
function countedItems(filled: number, { runs, isOpen }: Items): Items {
  const length = widthOf(runs)
  const count = Math.min(Math.max(filled, 0), length)
  const counted = [
    { item: filledItem, count },
    { item: values, count: length - count },
  ]
  return { runs: joinRuns(counted), isOpen, isPlaced: !isOpen && count === length }
}

/** `items`, or only their number when their places tell less than that. */
function atLeast(filled: number, items: Items): Items {
  return countFilled(items) >= filled ? items : countedItems(filled, items)
}

/** The items after `change` ran on each index from `start` up to `end`. */
export function changeRange(items: Items, start: number, end: number, change: ItemChange): Items {
  const length = lengthOf(items)
  if (!items.isPlaced) {
    const blank = { ...items, runs: [{ item: values, count: length }], isPlaced: true }
    const changed = changeRange(blank, start, end, change)
    const reached = Math.max((items.isOpen ? end : Math.min(end, length)) - start, 0)
    const lost = isFilled(change(someValue)) ? 0 : reached
    return countedItems(Math.max(countFilled(items) - lost, countFilled(changed)), changed)
  }
  const padded = [...items.runs, { item: items.isOpen ? values : hole, count: end - length }]
  const runs = joinRuns([
    ...cutRuns(padded, 0, start),
    ...cutRuns(padded, start, end).map(({ item, count }) => ({ item: change(item), count })),
    ...cutRuns(padded, end),
  ])
  // Only a sure write makes the list longer.
  const lastWritten = runs.findLastIndex(({ item }) => !item.includes("hole"))
  const newLength = Math.max(length, widthOf(runs.slice(0, lastWritten + 1)))
  const canGrow = cutRuns(runs, newLength).some(({ item }) => item.length > 1)
  return { runs: cutRuns(runs, 0, newLength), isOpen: items.isOpen || canGrow, isPlaced: true }
}

/** The items after `change` ran on one index that only a run can tell, or on another key. */
export function changeAnywhere(items: Items, change: ItemChange): Items {
  const canGrow = change(hole).some((value) => value !== "hole")
  const lost = isFilled(change(someValue)) ? 0 : 1
  return atLeast(countFilled(items) - lost, {
    ...items,
    runs: mapRuns(items, (item) => either(item, change(item))),
    isOpen: items.isOpen || canGrow,
  })
}

/** The change that `&&=`, `||=` or `??=` makes with `item` on its right side. */
export function logicalChange(operator: string, item: Item): ItemChange | undefined {
  const written = writtenOn.get(operator)
  if (written === undefined) return undefined
  return (before) => {
    const kept = before.filter((value) => !written.includes(value))
    const canWrite = before.some((value) => written.includes(value))
    return canWrite ? either(kept, item) : kept
  }
}

function shownValues(item: Item): Item {
  return item.filter((value) => value !== "hole" && value !== "hidden")
}

/** The item that a read of `item` gives. */
function readable(item: Item): Item {
  return either(shownValues(item), item.includes("hole") ? ["undefined"] : [])
}

/** The change that a copy of the key of `item` makes. */
function copyChange(item: Item): ItemChange {
  const copied = shownValues(item)
  const isSure = copied.length === item.length
  return (before) => either(copied, isSure ? [] : before)
}

/** The items after a copy of keys, of which only a run can tell the values. */
export function loseItems(items: Items, canChange: (index: number) => boolean): Items {
  const length = lengthOf(items)
  const change = copyChange(values)
  if (length > mostIndexes) return { ...changeRange(items, 0, length, change), isOpen: true }
  const indexes = Array.from({ length }, (_none, index) => index).filter(canChange)
  const lost = indexes.reduce((now, index) => changeRange(now, index, index + 1, change), items)
  return { ...lost, isOpen: true }
}

/** The items after the keys of the list `source` are copied to their list. */
export function copyItems(items: Items, source: Items): Items {
  const length = lengthOf(source)
  let offset = 0
  let now = items
  for (const { item, count } of source.isPlaced ? source.runs : [{ item: values, count: length }]) {
    now = changeRange(now, offset, offset + count, copyChange(item))
    offset += count
  }
  return source.isOpen ? loseItems(now, (index) => index >= length) : now
}

/** The items of `[...items]`. */
export function spreadItems(items: Items): Items {
  return { ...items, runs: mapRuns(items, readable) }
}

/** The items of an array literal with these parts. */
export function joinItems(parts: readonly Items[]): Items {
  const isOpen = parts.some((part) => part.isOpen)
  const joined = { runs: joinRuns(parts.flatMap(({ runs }) => runs)), isOpen, isPlaced: true }
  if (!isOpen && parts.every((part) => part.isPlaced)) return joined
  return countedItems(countFilled(joined), joined)
}

export function oneItem(item: Item): Items {
  return { runs: [{ item, count: 1 }], isOpen: false, isPlaced: true }
}

/** The index that a list method reads from `position`, when it is surely inside the list. */
function readPosition(position: number, items: Items): number | undefined {
  if (Number.isNaN(position) || (position < 0 && items.isOpen)) return undefined
  const length = lengthOf(items)
  const index = Math.trunc(position)
  return index < 0 ? Math.max(length + index, 0) : Math.min(index, length)
}

/** The items after `list.sort()`, which puts missing items at the end and holes last. */
export function sortItems(items: Items): Items {
  const held = items.runs.map(({ item }) => item)
  const others = held.filter((item) => !isFilled(item))
  const isExact =
    !items.isOpen && others.every(isMissing) && !held.some((item) => item.includes("hidden"))
  const count = countFilled(items)
  const sorted = [
    { item: isExact ? either(...held.filter(isFilled)) : filledItem, count },
    { item: isExact ? either(...others) : values, count: lengthOf(items) - count },
  ]
  return { runs: joinRuns(sorted), isOpen: items.isOpen, isPlaced: true }
}

export function reverseItems(items: Items): Items {
  if (items.isOpen || !items.isPlaced) return countedItems(countFilled(items), items)
  return { ...items, runs: items.runs.toReversed() }
}

/** The items after `list.fill(item, start, end)`, with NaN for an unknown position. */
export function fillItems(items: Items, item: Item, start: number, end: number): Items {
  if (start === 0 && end === Number.POSITIVE_INFINITY) {
    return { ...items, runs: joinRuns([{ item, count: lengthOf(items) }]), isPlaced: true }
  }
  const first = readPosition(start, items)
  const last = readPosition(end, items)
  if (first === undefined || last === undefined) {
    return { ...items, runs: mapRuns(items, (before) => either(before, item)) }
  }
  return changeRange(items, first, Math.max(first, last), () => item)
}

/** The items after `list.copyWithin(target, start, end)`, with NaN for an unknown position. */
export function moveItems(items: Items, target: number, start: number, end: number): Items {
  const { runs, isOpen, isPlaced } = items
  const length = lengthOf(items)
  const [to, first, last] = [target, start, end].map((position) => readPosition(position, items))
  if (isOpen || !isPlaced || to === undefined || first === undefined || last === undefined) {
    const all = either(...runs.map(({ item }) => item), isOpen ? values : [])
    return { runs: joinRuns([{ item: all, count: length }]), isOpen, isPlaced: true }
  }
  const count = Math.max(Math.min(last - first, length - to), 0)
  const moved = [
    ...cutRuns(runs, 0, to),
    ...cutRuns(runs, first, first + count),
    ...cutRuns(runs, to + count),
  ]
  return { ...items, runs: joinRuns(moved) }
}

/** What `one` and `other` have in common, for a change that may not run. */
function commonItems(one: Items, other: Items): Items {
  const runs: Run[] = []
  let [index, used] = [0, 0]
  for (const { item, count } of one.runs) {
    let left = count
    for (let run = other.runs[index]; left > 0 && run !== undefined; run = other.runs[index]) {
      const shared = Math.min(left, run.count - used)
      runs.push({ item: either(item, run.item), count: shared })
      left -= shared
      used += shared
      if (used === run.count) [index, used] = [index + 1, 0]
    }
  }
  const isOpen = one.isOpen || other.isOpen || lengthOf(one) !== lengthOf(other)
  const isPlaced = one.isPlaced && other.isPlaced
  const least = Math.min(countFilled(one), countFilled(other))
  const common = { runs: joinRuns(runs), isOpen, isPlaced }
  return isPlaced ? atLeast(least, common) : countedItems(least, common)
}

/** The items after changes that can run any number of times, in any order. */
export function settleItems(
  items: Items,
  changes: readonly ((items: Items) => Items)[],
  round = 0,
): Items {
  const next = changes.reduce((now, change) => commonItems(now, change(now)), items)
  if (JSON.stringify(next) === JSON.stringify(items)) return items
  // A long list can lose one item in each round.
  if (round === mostRounds) return { ...countedItems(0, next), isOpen: true }
  return settleItems(next, changes, round + 1)
}
