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
