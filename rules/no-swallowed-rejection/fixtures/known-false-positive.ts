declare function readCachedName(): Promise<string>

export async function nameOrPrompt() {
  const cached = await readCachedName().catch(() => undefined)
  if (cached === undefined) return "ask the user for a name"
  return cached
}
