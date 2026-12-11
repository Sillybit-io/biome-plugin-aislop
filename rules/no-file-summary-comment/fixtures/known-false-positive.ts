// Exports the public API; anything under internal/ may change without notice.
import { readFileSync } from "node:fs"

export const read = readFileSync
