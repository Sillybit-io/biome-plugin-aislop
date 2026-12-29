import { expect, test } from "bun:test"

declare function render(plan: string): string
declare function count(plan: string): number
declare function load(plan: string): Promise<number>

for (const [plan, paid] of [
  ["free", false],
  ["team", true],
] as const) {
  test(`labels the ${plan} plan`, async () => {
    expect(render(plan)).toContain(paid ? "Manage" : "Upgrade")
    expect(render(plan)).not.toContain((paid) ? "Upgrade" : "Manage")
    await expect(load(plan)).resolves.toBe(plan === "free" ? 1 : 5)
  })
}

for (const [plan, seats] of [
  ["free", count("free")],
  ["team", count("team")],
] as [string, number][]) {
  test(`counts the ${plan} plan`, () => {
    expect(count(plan)).toBe(seats)
  })
}

for (const [plan, seats, loaded] of [
  ["free", 1, count("free")],
  [("team" as const), 5, count("team")],
]) {
  const single = seats === 1
  test(`compares the ${plan} plan`, () => {
    expect(loaded).toEqual(single ? 1 : 5)
    expect(loaded).toBeCloseTo((2 <= seats ? 5 : 1), 0)
  })
}

test("reads each plan of a flat list", () => {
  for (const plan of ["free", "team"] as const) {
    const free = "free" === plan
    expect(count(plan)).toEqual(free ? 1 : 5)
    expect(count(plan)).toBe(plan !== "free" ? 5 : 1)
  }
  for (const paid of [true, false]) expect(render("team")).toContain(paid ? "a" : "e")
})

declare function loadExtras(): string[]

for (const [paid, ...extras] of [
  [true, ...loadExtras()],
  [false, ...loadExtras()],
] as const) {
  test(`titles a plan with ${extras.length} extras`, () => {
    expect(render("team")).toBe(paid ? "Paid" : "Free")
  })
}

test("reads a choice with grouped literals", () => {
  for (const paid of [true, false] as const) {
    expect(Number(paid)).toBe(paid ? (1) : 0)
    expect(Number(paid)).toBe((paid ? 1 : ((0))))
    expect(render("team")).toContain(paid ? ("Manage" as const) : "Upgrade")
  }
})

test("reads a comparison with a constant literal", () => {
  for (const paid of [true, false] as const) {
    const saved = (false as const) !== paid
    expect(Number(paid)).toBe(paid === (true as const) ? 1 : 0)
    expect(Number(paid)).toBe(((true) as const) === (paid) ? 1 : 0)
    expect(Number(paid)).toBe(paid === <const>true ? <const>1 : 0)
    expect(Number(paid)).toBe(saved ? 1 : 0)
  }
})
