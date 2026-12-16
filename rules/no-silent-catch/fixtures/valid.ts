declare const logger: {
  warn(...args: unknown[]): void
  error(...args: unknown[]): void
  debug(...args: unknown[]): void
}
declare const log: { info(...args: unknown[]): void }
declare const metrics: { warn(...args: unknown[]): void }
declare function work(): void
declare function report(error: unknown): void

export function passesError(): void {
  try {
    work()
  } catch (e) {
    logger.error("failed", e)
  }
}

export function rethrows(): void {
  try {
    work()
  } catch (e) {
    throw new Error("x", { cause: e })
  }
}

export function rethrowsAfterLog(): void {
  try {
    work()
  } catch {
    console.warn("failed")
    throw new Error("work failed")
  }
}

export function emptyBody(): void {
  try {
    work()
  } catch {}
}

export function handledElsewhere(): void {
  try {
    work()
  } catch (e) {
    console.log("reporting")
    report(e)
  }
}

export function destructuredRead(): void {
  try {
    work()
  } catch ({ message }) {
    console.error("request failed:", message)
  }
}

export function notALogger(): void {
  try {
    work()
  } catch {
    metrics.warn("work")
  }
}

export function noLogging(): number {
  try {
    work()
    return 1
  } catch {
    return 0
  }
}

export function nestedLog(): void {
  try {
    work()
  } catch (_error) {
    if (Math.random() > 0.5) {
      log.info("skipped")
    }
  }
}

export function markedUnused(): void {
  try {
    work()
  } catch (_e) {
    console.warn("skip")
  }
}

export function exitsProcess(): void {
  try {
    work()
  } catch {
    console.error("fatal")
    process.exit(1)
  }
}

export function debugLog(): void {
  try {
    work()
  } catch {
    logger.debug("cache miss")
  }
}

export function consoleDebug(): void {
  try {
    work()
  } catch {
    console.debug("cache miss")
  }
}

export function groupedLog(): void {
  try {
    work()
  } catch {
    ;(console.warn)("failed")
  }
}

export function templateKeyLog(): void {
  try {
    work()
  } catch {
    console[`warn`]("failed")
  }
}

export function consoleInfo(): void {
  try {
    work()
  } catch {
    console.info("using cached copy")
  }
}
