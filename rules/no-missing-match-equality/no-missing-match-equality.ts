import {
  type AnyJsAstNode,
  type AnyJsExpression,
  ast,
  defineRule,
  registerDiagnostic,
} from "@biomejs/runtime/plugin"
import { memberName, ungroup } from "../shared/syntax.ts"

const message =
  "aislop/noMissingMatchEquality: both regex captures can be missing, and two missing captures compare equal. Save one capture in a const, assert that it is defined, then compare."

const equalityMatchers = new Set(["toBe", "toEqual", "toStrictEqual"])
const captureIndex = /^[1-9]\d*$/

/** True for `/pattern/.exec(text)?.[1]`, with any capture number from 1 up. */
function isOptionalCapture(node: AnyJsAstNode | undefined): boolean {
  if (node?.kind === "JS_PARENTHESIZED_EXPRESSION") return isOptionalCapture(node.expression)
  if (node?.kind !== "JS_COMPUTED_MEMBER_EXPRESSION" || node.optionalChainToken === undefined) {
    return false
  }
  const index = node.member
  if (index?.kind !== "JS_NUMBER_LITERAL_EXPRESSION") return false
  if (!captureIndex.test(index.valueToken ?? "")) return false
  const execution = ungroup(node.object)
  if (execution?.kind !== "JS_CALL_EXPRESSION" || memberName(execution.callee) !== "exec") {
    return false
  }
  const callee = execution.callee
  if (callee?.kind !== "JS_STATIC_MEMBER_EXPRESSION") return false
  return ungroup(callee.object)?.kind === "JS_REGEX_LITERAL_EXPRESSION"
}

/** The `expect(...)` call that `matcher` is called on, with no `.not` or other modifier between. */
function expectCall(matcher: AnyJsExpression | undefined) {
  if (matcher?.kind !== "JS_STATIC_MEMBER_EXPRESSION") return undefined
  const call = matcher.object
  if (call?.kind !== "JS_CALL_EXPRESSION") return undefined
  const callee = call.callee
  if (callee?.kind !== "JS_IDENTIFIER_EXPRESSION") return undefined
  return callee.name?.valueToken === "expect" ? call : undefined
}

export const noMissingMatchEquality = defineRule({
  query: ast("JS_CALL_EXPRESSION"),
  run(call) {
    if (!equalityMatchers.has(memberName(call.callee) ?? "")) return
    const [actual] = expectCall(call.callee)?.arguments?.args ?? []
    const [expected] = call.arguments?.args ?? []
    if (!isOptionalCapture(actual) || !isOptionalCapture(expected)) return
    registerDiagnostic(call, "warning", message)
  },
})
