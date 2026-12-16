declare function fetchNames(): Promise<string[]>
declare function work(): string
declare const timer: ReturnType<typeof setTimeout>

export async function emptyList(): Promise<string[]> {
  try {
    return await fetchNames()
  } catch {
    return []
  }
}

export async function cleanupFirst(): Promise<string[]> {
  try {
    return await fetchNames()
  } catch {
    clearTimeout(timer)
    return []
  }
}

export function nothing(): string | undefined {
  try {
    return work()
  } catch (error) {
    return undefined
  }
}

export function nullValue(): string | null {
  try {
    return work()
  } catch {
    return null
  }
}

export function falseFlag(): string | false {
  try {
    return work()
  } catch {
    return false
  }
}

export function emptyText(): string {
  try {
    return work()
  } catch {
    return ''
  }
}

export function emptyObject(): Record<string, string> {
  try {
    return { name: work() }
  } catch {
    if (Math.random() > 0.5) {
      return ({})
    }
    return {}
  } finally {
    clearTimeout(timer)
  }
}

export function emptyTemplate(): string {
  try {
    return work()
  } catch {
    return ``
  }
}

export async function unusedWarning(): Promise<string[]> {
  try {
    return await fetchNames()
  } catch {
    const notify = () => console.warn("missing")
    return []
  }
}

export async function storedWarning(): Promise<string[]> {
  try {
    return await fetchNames()
  } catch {
    const queue: Array<() => void> = []
    queue.push(() => console.warn("missing"))
    return []
  }
}

export async function parseKeptForLater(text: string): Promise<string[]> {
  try {
    const parse = () => JSON.parse(text)
    return await fetchNames()
  } catch {
    return []
  }
}

export async function throwKeptForLater(): Promise<string[]> {
  try {
    return await fetchNames()
  } catch {
    const fail = () => {
      throw new Error("could not fetch names")
    }
    return []
  }
}

export async function warnedAsThisArg(names: string[]): Promise<string[]> {
  try {
    return await fetchNames()
  } catch {
    names.forEach(() => {}, () => console.warn("missing"))
    return []
  }
}

export async function namedWarnAsThisArg(names: string[]): Promise<string[]> {
  try {
    return await fetchNames()
  } catch {
    const notify = () => console.warn("missing")
    names.forEach(() => {}, notify)
    return []
  }
}

export async function namedWarnStored(): Promise<string[]> {
  try {
    return await fetchNames()
  } catch {
    const queue: Array<() => void> = []
    const notify = () => console.warn("missing")
    queue.push(notify)
    return []
  }
}

export async function parseAsThisArg(text: string): Promise<string[]> {
  try {
    ;[text].forEach(() => {}, () => JSON.parse(text))
    return await fetchNames()
  } catch {
    return []
  }
}

export async function throwAsThisArg(names: string[]): Promise<string[]> {
  try {
    return await fetchNames()
  } catch {
    names.forEach(() => {}, () => {
      throw new Error("could not fetch names")
    })
    return []
  }
}

export function otherConstructor(text: string): string {
  try {
    return new (Date)(text).toISOString()
  } catch {
    return ""
  }
}
