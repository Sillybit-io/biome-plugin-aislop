import { expect } from "bun:test"

declare const limit: number | undefined

// biome-ignore lint/plugin: the default is the documented limit
expect(100).toBe(limit ?? 100)
expect(100).toBe(limit ?? 100)
