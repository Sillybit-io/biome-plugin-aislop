import { type AnyJsAstNode, ast, defineRule, registerDiagnostic } from "@biomejs/runtime/plugin"
import { expectCall, memberCall, memberName, staticText, ungroup } from "../shared/syntax.ts"

const message =
  "aislop/noMixedStatusAssertion: this text also holds serialized context, so another field can supply the status word. Compare the status with toBe and pass the context as the expect message."

const paddedWord = /^ [a-z][\w-]* $/i

function isStatus(node: AnyJsAstNode | undefined): boolean {
  if (node?.kind === "JS_IDENTIFIER_EXPRESSION") return node.name?.valueToken === "status"
  return memberName(node) === "status"
}

function isSerialized(node: AnyJsAstNode | undefined): boolean {
  if (node?.kind !== "JS_CALL_EXPRESSION") return false
  const call = memberCall(node.callee)
  return call?.object === "JSON" && call.member === "stringify"
}

/** True for an untagged template with a status in one `${...}` and `JSON.stringify` in another. */
function mixesStatusWithContext(node: AnyJsAstNode | undefined): boolean {
  if (node?.kind !== "JS_TEMPLATE_EXPRESSION" || node.tag !== undefined) return false
  const values = node.elements.map((element) =>
    element.kind === "JS_TEMPLATE_ELEMENT" ? ungroup(element.expression) : undefined,
  )
  return values.some(isStatus) && values.some(isSerialized)
}

export const noMixedStatusAssertion = defineRule({
  query: ast("JS_CALL_EXPRESSION"),
  run(call) {
    if (memberName(call.callee) !== "toContain") return
    const [needle] = call.arguments?.args ?? []
    if (!paddedWord.test(staticText(needle) ?? "")) return
    const [actual] = expectCall(call.callee)?.arguments?.args ?? []
    if (mixesStatusWithContext(actual)) registerDiagnostic(call, "warning", message)
  },
})
