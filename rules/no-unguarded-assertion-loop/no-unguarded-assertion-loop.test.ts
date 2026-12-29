import { expect, test } from "bun:test"
import { join } from "node:path"
import { lintFixture } from "../../src/rule-test/lint-fixture.ts"

const rule = join(import.meta.dir, "no-unguarded-assertion-loop.ts")

async function lint(name: string) {
  const findings = await lintFixture(rule, join(import.meta.dir, "fixtures", name))
  return findings.toSorted((left, right) => left.line - right.line)
}

const loopsAt = (lines: number[]) =>
  lines.map((line) => ({ rule: "noUnguardedAssertionLoop", line }))

test("noUnguardedAssertionLoop reports each loop once in plain and parameterized tests", async () => {
  const lines = [13, 20, 25, 29, 30, 33, 38, 42, 49, 53, 59, 63, 64, 65, 69]
  expect(await lint("invalid.ts")).toEqual(loopsAt(lines))
})

test("noUnguardedAssertionLoop ignores a loop after a check that its collection has items", async () => {
  expect(await lint("guarded.ts")).toEqual([])
})

test("noUnguardedAssertionLoop reports a loop whose check proves nothing about its collection", async () => {
  const lines = [
    13, 18, 22, 30, 37, 44, 47, 54, 57, 60, 69, 81, 88, 95, 96, 103, 106, 112, 119, 122, 125, 132,
    135, 138, 144, 146, 149, 152, 155, 163, 170, 175, 178, 181, 184, 191, 201, 208, 211, 214, 217,
    231, 233, 241, 244, 247, 250, 253, 256, 259, 268, 271, 273, 288, 291, 294, 297, 300, 303, 306,
    309, 312, 315, 318, 325, 328, 331, 339, 342, 345, 348, 351, 354, 357, 360, 363, 366, 372, 375,
    381, 393, 396, 399, 402, 405, 408, 411, 414, 417, 424, 427, 430, 433, 436, 439, 442, 451, 454,
    466, 470, 474, 480, 490, 495, 517, 518, 519, 520, 521, 537, 548, 551, 554, 557, 564, 576, 579,
    582, 585, 588, 591, 604, 608, 612, 616, 620, 633, 636, 639, 642, 645, 647, 649, 652, 656, 668,
    671, 674, 677, 680, 692, 696, 700, 704, 706, 708, 716, 719, 722, 732, 736, 740, 744, 748, 752,
    756, 760, 772, 774, 776, 779, 781, 784, 795, 798, 801, 804, 807, 810, 814, 817, 828, 831, 834,
    837, 840, 843, 846, 849, 853, 861, 863, 876, 879, 882, 884, 887, 890, 893, 902, 906,
  ]
  expect(await lint("unproven.ts")).toEqual(loopsAt(lines))
})

test("noUnguardedAssertionLoop ignores fixed lists, unrelated checks and nested callbacks", async () => {
  expect(await lint("valid.ts")).toEqual([])
})

test("noUnguardedAssertionLoop still reports a collection that may be empty on purpose", async () => {
  expect(await lint("known-false-positive.ts")).toEqual(loopsAt([7]))
})
