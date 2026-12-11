let counter = 0
// Increment the counter
counter++
// Increment before the check so retries count
counter++
// Return early
if (counter > 3) counter = 0
// Increment counter because retries read it
counter++
// Increment counter only once per attempt
counter++
counter++ // increment counter
// The retry loop reads this value, so
// increment counter
counter++
// Increment counter
// so the retry loop sees the new value
counter++
/** Increment counter */
counter++
/* Increment counter */
counter++
// Counter increment
counter++
// Increments counter
counter++
// Create client
export const api = makeApi()
// Update cache
export function refresh(): void {
  cache.update()
}
// Check user
if (account) {
  counter++
  // Update account
}
// Increment
counter++

// Set since date
export const sinceDate = Date.now()
