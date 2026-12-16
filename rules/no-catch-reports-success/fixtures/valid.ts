import { statSync } from "node:fs"

declare function work(): void
declare const queue: { push(task: () => boolean): void }

export function returnsFalse(): boolean {
  try {
    work()
    return true
  } catch {
    return false
  }
}

export function reportsFailure(): { success: boolean; error?: unknown } {
  try {
    work()
    return { success: true }
  } catch (e) {
    return { success: false, error: e }
  }
}

export function readsTheError(): { ok: boolean; warning?: unknown } {
  try {
    work()
  } catch (error) {
    return { ok: true, warning: error }
  }
  return { ok: true }
}

export function rethrows(): boolean {
  try {
    work()
  } catch {
    if (Math.random() > 0.5) throw new Error("work failed")
    return true
  }
  return true
}

export function isMissing(path: string): boolean {
  try {
    statSync(path)
    return false
  } catch {
    return true
  }
}

export function isOlderThan(path: string, limit: number): boolean {
  try {
    return statSync(path).mtimeMs < limit
  } catch {
    return true
  }
}

export function isOlderThanThenCleans(path: string, limit: number): boolean {
  try {
    return statSync(path).mtimeMs < limit
  } catch {
    return true
  } finally {
    work()
  }
}

export function isOlderThanGrouped(path: string, limit: number): boolean {
  try {
    return (statSync(path).mtimeMs < limit)
  } catch {
    return (true)
  } finally {
    work()
  }
}

export function nestedCallback(): null {
  try {
    work()
  } catch {
    queue.push(() => {
      return true
    })
    return null
  }
  return null
}

export function otherValues(flag: boolean): { success: boolean; status: string } {
  try {
    work()
  } catch {
    return { success: flag, status: "error" }
  }
  return { success: true, status: "ok" }
}
