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
  const grouped = await loadName().catch(() => (undefined))
  const groupedNull = await loadName().catch(() => (null))
  const groupedRows = await loadRows().catch(() => ([]))
  const twiceNull = await loadName().catch(() => ((null)))
  const twiceSettings = await loadName().catch(() => (({})))
  const groupedQuoted = await loadName().catch(() => (``))
  return [
    missing,
    nothing,
    rows,
    flag,
    text,
    quoted,
    settings,
    grouped,
    groupedNull,
    groupedRows,
    twiceNull,
    twiceSettings,
    groupedQuoted,
  ]
}
