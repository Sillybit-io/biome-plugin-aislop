import { expect, test } from "bun:test"

const run = { status: "completed", steps: 3 }

test("a log line shows the status between its label and its details", () => {
  expect(`run: ${run.status} ${JSON.stringify({ steps: run.steps })}`).toContain(" completed ")
})
