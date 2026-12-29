import { expect, test } from "bun:test"

declare function loadName(): Promise<string>
declare function loadOther(): Promise<string>
declare function pause(): Promise<void>
declare const ready: boolean
declare const queue: { tail: Promise<string> }

export async function returnsRecovered() {
  const original = loadName()
  const recovered = original.catch(() => "")
  await pause()
  return recovered
}

export async function returnsAnother() {
  const original = loadName()
  const other = loadOther()
  original.catch(() => undefined)
  await pause()
  return other
}

export async function returnsAlias() {
  const original = loadName()
  const alias = original
  original.catch(() => undefined)
  return alias
}

export async function returnsShadowed() {
  const original = loadName()
  {
    const original = loadOther()
    original.catch(() => undefined)
  }
  return original
}

export async function returnsReassigned() {
  let original = loadName()
  original.catch(() => undefined)
  original = loadOther()
  return original
}

export async function returnsParameter(original: Promise<string>) {
  original.catch(() => undefined)
  return original
}

export async function returnsQueue() {
  queue.tail.catch(() => undefined)
  return queue.tail
}

export async function returnsOnlyWhenReady() {
  const original = loadName()
  original.catch(() => undefined)
  if (ready) return original
}

export async function returnsEarly() {
  const original = loadName()
  original.catch(() => undefined)
  for (const step of [pause]) {
    if (ready) return "early"
    await step()
  }
  return original
}

export async function catchesOnlyWhenReady() {
  const original = loadName()
  if (ready) original.catch(() => undefined)
  return original
}

export async function returnsFromBlock() {
  const original = loadName()
  if (ready) {
    original.catch(() => undefined)
    return original
  }
}

export async function returnsRecoveredCall() {
  const original = loadName()
  original.catch(() => undefined)
  return original.catch(() => null)
}

export async function readsLater() {
  const original = loadName()
  original.catch(() => undefined)
  console.log(await original)
}

test("another promise is verified", async () => {
  const original = loadName()
  const other = loadOther()
  await original.catch(() => undefined)
  await expect(other).rejects.toThrow("no name")
})

test("the assertion comes after more work", async () => {
  const original = loadName()
  await original.catch(() => undefined)
  await pause()
  await expect(original).rejects.toThrow("no name")
})

test("the assertion is not awaited", async () => {
  const original = loadName()
  await original.catch(() => undefined)
  expect(original).rejects.toThrow("no name")
})

test("the assertion is conditional", async () => {
  const original = loadName()
  await original.catch(() => undefined)
  if (ready) await expect(original).rejects.toThrow("no name")
})

test("the promise was reassigned", async () => {
  let original = loadName()
  original = loadOther()
  await original.catch(() => undefined)
  await expect(original).rejects.toThrow("no name")
})

test("the assertion reads a shadowing name", async () => {
  const original = loadName()
  await original.catch(() => undefined)
  await (async (original: Promise<string>) => {
    await expect(original).rejects.toThrow("no name")
  })(loadOther())
})

test("the recovered promise is verified", async () => {
  const original = loadName()
  const recovered = original.catch(() => undefined)
  await expect(recovered).rejects.toThrow("no name")
})

test("the recovered value is stored", async () => {
  const original = loadName()
  const stored = await original.catch(() => undefined)
  await expect(original).rejects.toThrow("no name")
  expect(stored).toBe("name")
})

test("the promise is expected to resolve", async () => {
  const original = loadName()
  await original.catch(() => undefined)
  await expect(original).resolves.toBe("name")
})

export async function waitsAndReturnsAnother() {
  const original = loadName()
  await original.catch(() => undefined)
  return loadOther()
}

export async function waitsAndReturnsEarly() {
  const original = loadName()
  await original.catch(() => undefined)
  if (ready) return "early"
  return original
}

test("the promise resolves to another value", async () => {
  const original = loadName()
  await original.catch(() => undefined)
  await expect(original).resolves.not.toBe("name")
})

test("the awaited call is not a matcher", async () => {
  const original = loadName()
  await original.catch(() => undefined)
  await expect(original).rejects.toString()
})

test("the grouped call is not a matcher", async () => {
  const original = loadName()
  await original.catch(() => undefined)
  await (expect(original).rejects.not).toLocaleString()
})

test("the grouped assertion expects a value", async () => {
  const original = loadName()
  await original.catch(() => undefined)
  await (expect(original).resolves).toBe("name")
})

test("the grouped assertion reads another promise", async () => {
  const original = loadName()
  const other = loadOther()
  await original.catch(() => undefined)
  await (expect(other).rejects).toThrow("no name")
})
