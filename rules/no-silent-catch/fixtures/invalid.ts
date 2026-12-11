declare const logger: { warn(...args: unknown[]): void; error(...args: unknown[]): void }
declare const log: { warn(...args: unknown[]): void }
declare function work(): void

export function noBinding(): void {
  try {
    work()
  } catch {
    console.log("failed")
  }
}

export function unreadBinding(): void {
  try {
    work()
  } catch (e) {
    logger.warn("retrying")
  }
}

export function nestedWarn(): void {
  try {
    work()
  } catch (e) {
    if (Math.random() > 0.5) {
      log.warn("skipped")
    }
  }
}

export function destructured(): void {
  try {
    work()
  } catch ({ message }) {
    console.error("request failed")
  }
}
