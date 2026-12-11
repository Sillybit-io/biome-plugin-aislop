// CI, 2026-03-02: the cache test flaked
export const cacheTimeout = 30
// Decision 2026-03-02: retries raised
export const retries = 5
/* Broke in production on 2026-01-15, so the batch size stays small. */
export const batchSize = 10
export const ttl = 60 // incident 2026-02-01: ttl lowered after the outage
/**
 * Parses the queue config.
 * The owner decided on 2026-04-20 to keep the old format.
 */
export function parseQueue(): void {}
