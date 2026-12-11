// Import helpers
import { helpers } from "./helpers.ts"
let counter = helpers.length
// Increment counter
counter++
// Decrement counter
counter--
// Set user name
const userName = "Ada"
// Get users.
export const users = [userName]
// Initialize store
const store = initializeStore(users)
// Update store cache
store.updateCache()
// Loop items
for (const item of store.items) {
  counter += item.length
}
// Check user
if (userName) {
  counter++
}
// Call init
init()
export function total(prices: number[]): number {
  const sum = prices.length
  // Return sum
  return sum
}
export class Account {
  // Create account id
  readonly accountId = createId()
}
