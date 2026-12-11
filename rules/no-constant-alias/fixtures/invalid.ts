const LIST_LIMIT = 50
const MAX_ITEMS = LIST_LIMIT
const MAX_RETRIES = 3
export const RETRY_CAP = MAX_RETRIES
const PAGE_SIZE = LIST_LIMIT,
  RETRIES = MAX_RETRIES
export function backoff(): number {
  const BACKOFF_MS = MAX_RETRIES
  return BACKOFF_MS * MAX_ITEMS * RETRY_CAP * PAGE_SIZE * RETRIES
}
const API_V2 = MAX_RETRIES
export { API_V2 }
