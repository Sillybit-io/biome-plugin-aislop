declare function loadName(): Promise<string>

export async function warmUp() {
  const original = loadName()
  // biome-ignore lint/plugin: a failed warm-up is harmless
  original.catch(() => undefined)
  // biome-ignore lint/plugin: a failed warm-up is harmless
  const name = await loadName().catch(() => undefined)
  original.catch(() => undefined)
  return name
}
