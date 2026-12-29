import { expect } from "bun:test"

export function expectReadyInText(status: string, context: unknown): void {
  expect(`status: ${status} ${JSON.stringify(context)}`).toContain(" ready ")
}

export function expectReadyStatus(status: string, context: unknown): void {
  expect(status, JSON.stringify(context)).toBe("ready")
}
