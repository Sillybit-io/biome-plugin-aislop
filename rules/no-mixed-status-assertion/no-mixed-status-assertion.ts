import { type AnyJsAstNode, ast, defineRule, registerDiagnostic } from "@biomejs/runtime/plugin"
import { memberCall, propertyName, readAssertion, staticText, unwrap } from "../shared/syntax.ts"

const message =
  "aislop/noMixedStatusAssertion: this text also holds serialized context, so another field can supply the status word. Compare the status with toBe and pass the context as the expect message."

const paddedWord = /^ [a-z][\w-]* $/i

function isStatus(node: AnyJsAstNode | undefined): boolean {
  if (node?.kind === "JS_IDENTIFIER_EXPRESSION") return node.name?.valueToken === "status"
  return propertyName(node) === "status"
}

function isSerialized(node: AnyJsAstNode | undefined): boolean {
  if (node?.kind !== "JS_CALL_EXPRESSION") return false
  const call = memberCall(node.callee, { loose: true })
  return call?.object === "JSON" && call.member === "stringify"
}

/** True for an untagged template with a status in one `${...}` and `JSON.stringify` in another. */
function mixesStatusWithContext(node: AnyJsAstNode | undefined): boolean {
  const text = unwrap(node)
  if (text?.kind !== "JS_TEMPLATE_EXPRESSION" || text.tag !== undefined) return false
  const values = text.elements.map((element) =>
    element.kind === "JS_TEMPLATE_ELEMENT" ? unwrap(element.expression) : undefined,
  )
  return values.some(isStatus) && values.some(isSerialized)
}

export const noMixedStatusAssertion = defineRule({
  query: ast("JS_CALL_EXPRESSION"),
  run(call) {
    const assertion = readAssertion(call)
    if (assertion?.matcher !== "toContain" || assertion.modifiers.length > 0) return
    if (!paddedWord.test(staticText(unwrap(assertion.expected[0])) ?? "")) return
    if (mixesStatusWithContext(assertion.actual)) registerDiagnostic(call, "warning", message)
  },
})
