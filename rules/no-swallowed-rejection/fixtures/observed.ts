import { expect, test } from "bun:test"

declare function loadName(): Promise<string>
declare function pause(): Promise<void>
declare const steps: (() => Promise<void>)[]

export async function returnsOriginal() {
  const original = loadName()
  original.catch(() => undefined)
  await pause()
  for (const step of steps) {
    await step()
  }
  return original
}

export const voided = (names: string[]) => {
  const count = names.length
  const original: Promise<string> = loadName()
  void original.catch(() => null)
  const labels = names.map((name) => {
    return `${name} of ${count}`
  })
  steps.push(async () => console.log(labels))
  return original
}

test("the rejection is verified right after it settles", async () => {
  const original = loadName()
  await original.catch(() => undefined)
  await expect(original).rejects.toThrow("no name")
})

test("the assertion may carry a message", async () => {
  const original = loadName()
  await (original.catch)((() => (null)))
  await expect(original, "the load should fail").rejects.toBeInstanceOf(Error)
})

export async function returnsAfterWait() {
  const original = loadName()
  await original.catch(() => undefined)
  return original
}

test("the subject may be grouped", async () => {
  const original = loadName()
  await original.catch(() => undefined)
  await expect((original)).rejects.toThrow("no name")
})

test("the rejection is not the given one", async () => {
  const original = loadName()
  await original.catch(() => undefined)
  await expect(original).rejects.not.toThrow("permission denied")
})

test("the modifier may be grouped", async () => {
  const original = loadName()
  await original.catch(() => undefined)
  await (expect(original).rejects).toThrow("no name")
})

test("every part of the assertion may be grouped", async () => {
  const original = loadName()
  await (original as Promise<string>).catch(() => undefined)
  await (((expect)((original)!))["rejects"].not.toThrow)("permission denied")
})

export async function returnsGroupedOriginal() {
  const original = loadName()
  original.catch(() => undefined)
  return (original as Promise<string>)
}
