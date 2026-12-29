import { expect, test } from "bun:test"

declare const page: { title: string; warnings: string[] }

test("a warning, when the page has one, ends with a full stop", () => {
  expect(page.title).toBe("Totals")
  for (const warning of page.warnings) {
    expect(warning).toEndWith(".")
  }
})
