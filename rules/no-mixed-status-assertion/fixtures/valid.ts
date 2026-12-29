import { expect, test } from "bun:test"

declare const status: string
declare const body: unknown
declare const output: string
declare const run: { status: string; statusText: string; state: string }
declare function render(strings: TemplateStringsArray, ...values: unknown[]): string
declare function describeRun(value: unknown): string

test("only one of the two parts", () => {
  expect(`status: ${status} `).toContain(" completed ")
  expect(`status: ${status} ${output}`).toContain(" completed ")
  expect(`body: ${JSON.stringify(body)}`).toContain(" completed ")
  expect(`body: ${JSON.stringify({ status })}`).toContain(" completed ")
  expect(`status JSON.stringify(body) ${output}`).toContain(" completed ")
  expect(`status: ${status} ${describeRun(body)}`).toContain(" completed ")
})

test("a needle that is not one padded word", () => {
  expect(`status: ${status} ${JSON.stringify(body)}`).toContain("completed")
  expect(`status: ${status} ${JSON.stringify(body)}`).toContain(" completed")
  expect(`status: ${status} ${JSON.stringify(body)}`).toContain("completed ")
  expect(`status: ${status} ${JSON.stringify(body)}`).toContain(" not completed ")
  expect(`status: ${status} ${JSON.stringify(body)}`).toContain(" completed\n")
  expect(`status: ${status} ${JSON.stringify(body)}`).toContain(" 200 ")
  expect(`status: ${status} ${JSON.stringify(body)}`).toContain(` ${output} `)
  expect(`status: ${status} ${JSON.stringify(body)}`).toContain(output)
})

test("a tagged template, a negation or another matcher", () => {
  expect(render`status: ${status} ${JSON.stringify(body)}`).toContain(" completed ")
  expect(`status: ${status} ${JSON.stringify(body)}`).not.toContain(" failed ")
  expect(`status: ${status} ${JSON.stringify(body)}`).toMatch(" completed ")
})

test("another property", () => {
  expect(`state: ${run.state} ${JSON.stringify(run)}`).toContain(" completed ")
  expect(`text: ${run.statusText} ${JSON.stringify(run)}`).toContain(" completed ")
  expect(`length: ${run.status.length} ${JSON.stringify(run)}`).toContain(" completed ")
})

test("a list, joined strings or plain output", () => {
  expect([status, JSON.stringify(body)]).toContain(" completed ")
  expect([`status: ${status} ${JSON.stringify(body)}`]).toContain(" completed ")
  expect("status: " + status + " " + JSON.stringify(body)).toContain(" completed ")
  expect(output).toContain(" completed ")
})

test("the status compared directly, with the context as the message", () => {
  expect(run.status, JSON.stringify(run)).toBe("completed")
  expect(status, `status: ${status} ${JSON.stringify(body)}`).toBe("completed")
})

test("grouped forms of the other checks", () => {
  expect((render`status: ${status} ${JSON.stringify(body)}`)).toContain((" completed "))
  expect((`status: ${status} ${JSON.stringify(body)}`)).toContain(("completed"))
  expect((`status: ${status} ${output}`)).toContain((" completed "));
  (expect(`status: ${status} ${JSON.stringify(body)}`).not).toContain(" failed ");
  (expect(status, `status: ${status} ${JSON.stringify(body)}`)).toBe((" completed "))
})
