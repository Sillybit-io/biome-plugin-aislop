declare function loadName(): Promise<string>
declare function loadRows(): Promise<string[]>

export async function readAll() {
  const missing = await loadName().catch(() => undefined)
  const nothing = await loadName().catch((_error) => null)
  const rows = await loadRows().catch(() => [])
  const flag = await loadName().catch((_error: unknown) => false)
  const text = await loadName().catch(() => "")
  const quoted = await loadName().catch(() => ``)
  const settings = await loadName().catch(() => ({}))
  return [missing, nothing, rows, flag, text, quoted, settings]
}
