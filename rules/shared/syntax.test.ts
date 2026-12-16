import { describe, expect, test } from "bun:test"
import { isTestFile } from "./syntax.ts"

describe("isTestFile", () => {
  test("is true for a .test. or .spec. file name", () => {
    expect(isTestFile("src/api/user.test.ts")).toBe(true)
    expect(isTestFile("src/api/user.spec.tsx")).toBe(true)
    expect(isTestFile("sample.test.js")).toBe(true)
  })

  test("is true for a file under a test folder", () => {
    expect(isTestFile("src/__tests__/user.ts")).toBe(true)
    expect(isTestFile("test/setup.ts")).toBe(true)
    expect(isTestFile("packages/api/tests/helpers.ts")).toBe(true)
    expect(isTestFile("e2e/login.ts")).toBe(true)
    expect(isTestFile("C:\\repo\\tests\\helpers.ts")).toBe(true)
  })

  test("is false when test only appears inside a name", () => {
    expect(isTestFile("src/latest/contest.ts")).toBe(false)
    expect(isTestFile("src/testing/inspect.ts")).toBe(false)
    expect(isTestFile("src/api/user.ts")).toBe(false)
  })
})
