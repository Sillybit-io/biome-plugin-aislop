export function total(prices: number[]): number {
  // Adds up every price in the list.
  // The list may be empty, which gives zero.
  // Prices are in cents, so no rounding happens here.
  // Negative prices are refunds and count as well.
  // The caller formats the result for display.
  const sum = prices.reduce((a, b) => a + b, 0)
  return sum
}

// The queue holds jobs in the order they arrived.
// A worker takes the oldest job first.
// A job that fails goes back to the end of the queue.
// After three failures a job is dropped.
// Dropped jobs are logged with their last error.
// The queue never grows past the limit below.
export const queueLimit = 100

export const retries = 3 // a trailing note starts no run
// The timeout is in milliseconds.
// It covers the whole request, retries included.
// A slow server can still answer inside it.
// Raise it only for large uploads.
// Lower values make tests flaky.
export const timeout = 5000
