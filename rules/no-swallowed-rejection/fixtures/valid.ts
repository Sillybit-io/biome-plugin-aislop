declare function loadName(): Promise<string>
declare function reportError(error: unknown): void

const fallbackName = "guest"

export async function readHandled() {
  const empty = await loadName().catch(() => {})
  const named = await loadName().catch(() => fallbackName)
  const logged = await loadName().catch((error) => reportError(error))
  const passed = await loadName().catch(reportError)
  const text = await loadName().catch(() => "unknown")
  const rows = await loadName().catch(() => ["guest"])
  const settings = await loadName().catch(() => ({ theme: "light" }))
  const thrown = await loadName().catch((error) => {
    throw new Error("could not load the name", { cause: error })
  })
  return [empty, named, logged, passed, text, rows, settings, thrown]
}
