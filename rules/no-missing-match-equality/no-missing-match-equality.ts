import { type AnyJsAstNode, ast, defineRule, registerDiagnostic } from "@biomejs/runtime/plugin"
import { isMember, numericValue, propertyName, readAssertion, unwrap } from "../shared/syntax.ts"

const message =
  "aislop/noMissingMatchEquality: both regex captures can be missing, and two missing captures compare equal. Save one capture in a const, assert that it is defined, then compare."

const equalityMatchers = new Set(["toBe", "toEqual", "toStrictEqual"])

/** True for `/pattern/.exec(text)?.[1]`, with any capture number from 1 up. */
function isOptionalCapture(node: AnyJsAstNode | undefined): boolean {
  const capture = unwrap(node)
  if (capture?.kind !== "JS_COMPUTED_MEMBER_EXPRESSION") return false
  if (capture.optionalChainToken === undefined) return false
  const index = numericValue(unwrap(capture.member))
  if (!Number.isInteger(index) || index < 1) return false
  const execution = unwrap(capture.object)
  if (execution?.kind !== "JS_CALL_EXPRESSION") return false
  const callee = unwrap(execution.callee)
  if (!isMember(callee) || propertyName(callee) !== "exec") return false
  return unwrap(callee.object)?.kind === "JS_REGEX_LITERAL_EXPRESSION"
}

export const noMissingMatchEquality = defineRule({
  query: ast("JS_CALL_EXPRESSION"),
  run(call) {
    const assertion = readAssertion(call)
    if (assertion === undefined || assertion.modifiers.length > 0) return
    if (!equalityMatchers.has(assertion.matcher)) return
    if (!isOptionalCapture(assertion.actual) || !isOptionalCapture(assertion.expected[0])) return
    registerDiagnostic(call, "warning", message)
  },
})
