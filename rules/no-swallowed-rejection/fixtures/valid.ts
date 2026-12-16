declare function loadName(): Promise<string>
declare function reportError(error: unknown): void

const fallbackName = "guest"
const method = Math.random() > 0.5 ? "catch" : "then"
const tag = (_parts: TemplateStringsArray) => "guest"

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
  const groupedName = await loadName().catch(() => (fallbackName))
  const groupedCall = await loadName().catch((error) => (reportError(error)))
  const groupedText = await loadName().catch(() => ("unknown"))
  const twiceName = await loadName().catch(() => ((fallbackName)))
  const tagged = await loadName().catch(() => tag``)
  const groupedTagged = await loadName().catch(() => (tag``))
  const groupedArrowName = await loadName().catch((() => fallbackName))
  const groupedArrowBlock = await loadName().catch((() => {}))
  const groupedArrowCall = await (loadName().catch)(((error) => reportError(error)))
  const otherMethod = await loadName()[method](() => null)
  return [
    empty,
    named,
    logged,
    passed,
    text,
    rows,
    settings,
    thrown,
    groupedName,
    groupedCall,
    groupedText,
    twiceName,
    tagged,
    groupedTagged,
    groupedArrowName,
    groupedArrowBlock,
    groupedArrowCall,
    otherMethod,
  ]
}
