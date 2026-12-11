declare function save(): Promise<void>
declare function work(): void
declare const logger: { warn(...args: unknown[]): void }

export async function successFlag(): Promise<{ success: boolean }> {
  try {
    await save()
    return { success: true }
  } catch {
    return { success: true }
  }
}

export function plainTrue(): boolean {
  try {
    work()
    return true
  } catch (e) {
    return true
  }
}

export function okFlag(): { ok: boolean; items: string[] } {
  try {
    work()
    return { ok: true, items: ["a"] }
  } catch {
    logger.warn("work failed")
    return { ok: true, items: [] }
  }
}

export function statusOk(): { status: string } {
  try {
    work()
  } catch {
    return { status: "ok" }
  }
  return { status: "ok" }
}

export function statusSuccess(): { status: string } {
  try {
    work()
  } catch {
    return { status: 'success' }
  }
  return { status: "done" }
}

export function quotedKey(): { success: boolean } {
  try {
    work()
  } catch {
    if (Math.random() > 0.5) {
      return { "success": (true) }
    }
  }
  return { success: false }
}
