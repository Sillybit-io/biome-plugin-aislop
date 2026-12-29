import { expect, test } from "bun:test"

declare const status: string
declare const body: unknown
declare const run: { status: string; result?: { status: string } }

test("the run completes", () => {
  expect(`status: ${status} ${JSON.stringify(body)}`).toContain(" completed ")
  expect(`status: ${run.status} ${JSON.stringify(run)}`).toContain(" completed ")
  expect(`${JSON.stringify(body)} ${run.result?.status} `).toContain(' in_progress ')
  expect(`status: ${(status)} ${JSON.stringify(body, null, 2)}`, "run").toContain(` completed `)
  expect(
    `status: ${status} ${JSON.stringify(body)}`,
  ).toContain(
    " completed ",
  )
})

export function expectCompleted(label: string, attempt: number, response: Response, text: string) {
  expect(
    `${label} #${attempt}: ${response.status} ${JSON.stringify({ text })} after ${attempt * 2} s`,
  ).toContain(" completed ")
}

export function expectCompletedStatus(label: string, attempt: number, text: string) {
  expect(status, `${label} #${attempt}: ${JSON.stringify({ text })}`).toBe("completed")
}

test("the parts of the search are grouped", () => {
  expect((`status: ${status} ${JSON.stringify(body)}`)).toContain(" completed ")
  expect(`status: ${status} ${JSON.stringify(body)}`).toContain((" completed "))
  expect(((`status: ${(run.status)} ${(JSON.stringify)(body)}`))).toContain((` completed `) as string);
  (expect(`status: ${status} ${JSON.stringify(body)}`)).toContain(" completed ");
  (expect(`status: ${run["status"]} ${JSON.stringify(body)}`).toContain)(" completed ")
})
