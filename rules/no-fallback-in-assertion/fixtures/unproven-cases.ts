import { expect, test } from "bun:test"

type Result = { free: boolean; label: string; seats?: number }
declare const plans: string[]
declare const more: [string, boolean][]
declare const result: Result
declare const flag: boolean
declare function run(plan: string): Result
declare function isFree(plan: string): boolean

for (const [plan, free] of [
  ["free", true],
  ["team", false],
] as const) {
  test(`checks the ${plan} plan`, () => {
    const actual = run(plan)
    expect(actual.label).toBe(actual.free ? "Upgrade" : "Manage")
    const { label } = run(plan)
    expect(actual.free).toBe(label === "Upgrade" ? true : false)
    const derived = actual.label === "Upgrade"
    expect(actual.free).toBe(derived ? true : false)
    expect(free ? "Upgrade" : "Manage").toBe(actual.label)
    expect(actual.seats).toBe(free ? 1 : result.seats)
    expect(actual.seats ?? 0).toBe(free ? 1 : 5)
    expect(actual.seats).toBeCloseTo(free ? 1 : 5, result.seats ?? 0)
    expect(actual).toEqual({ free, label: free ? "Upgrade" : "Manage" })
    expect(actual.label).toBe(isFree(plan) ? "Upgrade" : "Manage")
    let changing = plan === "free"
    if (actual.free) changing = true
    expect(actual.label).toBe(changing ? "Upgrade" : "Manage")
    const copied = free
    expect(actual.label).toBe(copied ? "Upgrade" : "Manage")
    const twice = derived === true
    expect(actual.label).toBe(twice ? "Upgrade" : "Manage")
    expect(actual.label).toBe(plan === result.label ? "Upgrade" : "Manage")
  })
  test(`shadows the ${plan} plan`, () => {
    const { free } = run(plan)
    expect(run(plan).label).toBe(free ? "Upgrade" : "Manage")
    const check = (plan: string) => {
      expect(run(plan).label).toBe(plan === "free" ? "Upgrade" : "Manage")
    }
    check(result.label)
  })
}

test("needs a literal in the selected slot of every row", () => {
  for (const [plan, free] of [
    ["free", true],
    ["team", isFree("team")],
  ] as const) {
    expect(run(plan).label).toBe(free ? "Upgrade" : "Manage")
    expect(run(plan).label).toBe(plan === "free" ? "Upgrade" : "Manage")
  }
  for (const [plan, free = flag] of [["free", true], ["team"]] as const) {
    expect(run(plan).label).toBe(free ? "Upgrade" : "Manage")
  }
  for (const [plan, free] of [["free", true], ...more] as const) {
    expect(run(plan).label).toBe(free ? "Upgrade" : "Manage")
  }
  for (const [plan, ...rest] of [["free", true]] as const) {
    expect(run(plan).label).toBe(rest ? "Upgrade" : "Manage")
  }
  for (const [[free]] of [[[true]], [[false]]] as const) {
    expect(result.label).toBe(free ? "Upgrade" : "Manage")
  }
})

test("needs an inline constant list", () => {
  for (const plan of plans) {
    expect(run(plan).label).toBe(plan === "free" ? "Upgrade" : "Manage")
  }
  for (let plan of ["free", "team"]) {
    if (flag) plan = result.label
    expect(run(plan).label).toBe(plan === "free" ? "Upgrade" : "Manage")
  }
  for (const index in ["free", "team"]) {
    expect(result.label).toBe(index === "0" ? "Upgrade" : "Manage")
  }
  expect(result.label).toBe(flag ? "Upgrade" : "Manage")
})

declare const flags: boolean[]

test("needs a selected slot that no spread can move or fill", () => {
  for (const [plan, free] of [["free", ...flags], ["team", false]] as const) {
    expect(run(plan).label).toBe(free ? "Upgrade" : "Manage")
  }
  for (const [free, plan] of [...flags.map((item) => [item, "free"]), [false, "team"]] as const) {
    expect(result.label, String(plan)).toBe(free ? "Upgrade" : "Manage")
  }
})

test("needs two literals and a fixed selector, grouped or not", () => {
  for (const paid of [true, false] as const) {
    expect(result.seats).toBe(paid ? 1 : (result.seats))
    expect(result.seats).toBe(result.free ? (1) : 0)
    expect(paid ? (1) : 0).toBe(result.seats)
    expect(result.seats).toBe(paid ? 1 : (result.seats ?? 0))
  }
})

test("needs a case value beside a constant literal", () => {
  for (const paid of [true, false] as const) {
    const saved = result.free === (true as const)
    expect(result.seats).toBe(result.free === (true as const) ? 1 : 0)
    expect(result.seats).toBe((true as const) === result.free ? 1 : 0)
    expect(result.seats).toBe(paid === (flag as boolean) ? 1 : 0)
    expect(result.seats).toBe(saved ? 1 : 0)
    expect(paid === (true as const) ? 1 : 0).toBe(result.seats)
  }
})
