declare function fetchNames(): Promise<string[]>
declare function work(): string
declare const logger: { info(...args: unknown[]): void }
declare const queue: { push(task: () => string[]): void }

export function parsedNames(text: string): string[] {
  try {
    return JSON.parse(text)
  } catch {
    return []
  }
}

export function host(text: string): string {
  try {
    return new URL(text).host
  } catch {
    return ""
  }
}

export async function warned(): Promise<string[]> {
  try {
    return await fetchNames()
  } catch {
    console.warn("could not fetch names")
    return []
  }
}

export async function loggedQuietly(): Promise<string[]> {
  try {
    return await fetchNames()
  } catch {
    logger.info("no names yet")
    return []
  }
}

export function successFlag(): boolean | { ok: boolean } {
  try {
    work()
  } catch {
    if (Math.random() > 0.5) return { ok: true }
    return true
  }
  return false
}

export function bareReturn(): void {
  try {
    work()
  } catch {
    return
  }
}

export function readsTheError(): { names: string[]; error?: unknown } {
  try {
    return { names: [work()] }
  } catch (error) {
    return { names: [], error }
  }
}

export function rethrows(): string[] {
  try {
    return [work()]
  } catch {
    if (Math.random() > 0.5) throw new Error("work failed")
    return []
  }
}

export function realValue(): string {
  try {
    return work()
  } catch {
    return "guest"
  }
}

export function nestedCallback(): string {
  try {
    return work()
  } catch {
    queue.push(() => {
      return []
    })
    return "queued"
  }
}

export function parsedByKey(text: string): string[] {
  try {
    return JSON["parse"](text)
  } catch {
    return []
  }
}

export async function warnedByKey(): Promise<string[]> {
  try {
    return await fetchNames()
  } catch {
    console["warn"]("missing")
    return []
  }
}

export async function warnedInCallback(names: string[]): Promise<string[]> {
  try {
    return await fetchNames()
  } catch {
    names.forEach((name) => console.warn("missing", name))
    return []
  }
}

export async function warnedGrouped(): Promise<string[]> {
  try {
    return await fetchNames()
  } catch {
    ;(console.warn)("missing")
    return []
  }
}

export async function warnedByTemplateKey(): Promise<string[]> {
  try {
    return await fetchNames()
  } catch {
    console[`warn`]("missing")
    return []
  }
}

export async function warnedThroughHelper(): Promise<string[]> {
  try {
    return await fetchNames()
  } catch {
    const notify = () => console.warn("missing")
    notify()
    return []
  }
}

export async function warnedThroughDeclaredHelper(): Promise<string[]> {
  try {
    return await fetchNames()
  } catch {
    function notify(): void {
      console.warn("missing")
    }
    notify()
    return []
  }
}

export function parsedThroughHelper(text: string): string[] {
  try {
    const parse = () => JSON.parse(text)
    return parse()
  } catch {
    return []
  }
}

export function rethrowsThroughHelper(): string[] {
  try {
    return [work()]
  } catch {
    const fail = () => {
      throw new Error("work failed")
    }
    fail()
    return []
  }
}

export function templates(): string {
  try {
    return work()
  } catch {
    if (Math.random() > 0.5) return `guest`
    return `guest-${Date.now()}`
  }
}
