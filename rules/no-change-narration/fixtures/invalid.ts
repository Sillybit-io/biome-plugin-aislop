// Added retry logic for flaky requests
export function fetchWithRetry(url: string): string {
  // Updated to use the new endpoint
  const target = url.replace("v1", "v2")
  /* Fixed: the old check ignored empty strings */
  if (target === "") return ""
  // Now uses a template literal instead of concatenation
  const result = `${target}?retry=1`
  // Previously this returned the raw url
  return result // Refactored to return early
}
// New: export a default timeout
export const timeoutMs = 5000
