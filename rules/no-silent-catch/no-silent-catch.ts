import {
  type AnyJsExpression,
  ast,
  defineRule,
  type JsCatchClause,
  nodeKinds,
  registerDiagnostic,
} from "@biomejs/runtime/plugin"
import { readsError } from "../shared/catch.ts"
import { memberCall } from "../shared/syntax.ts"

const calls = nodeKinds("JS_CALL_EXPRESSION")
const throws = nodeKinds("JS_THROW_STATEMENT")

const loggerObjects = new Set(["logger", "log"])
const loggerMethods = new Set(["error", "warn", "log"])
// Debug and info logs mark an expected miss, not a lost error.
const quietMethods = new Set(["debug", "info"])

const message =
  "aislop/noSilentCatch: this catch logs a message but drops the error. Pass the error to the log call, or rethrow it."

function isLogCall(callee: AnyJsExpression | undefined): boolean {
  const call = memberCall(callee)
  if (call === undefined || quietMethods.has(call.member)) return false
  if (call.object === "console") return true
  return loggerObjects.has(call.object) && loggerMethods.has(call.member)
}

function isProcessExit(callee: AnyJsExpression | undefined): boolean {
  const call = memberCall(callee)
  return call?.object === "process" && call.member === "exit"
}

function markedUnused(clause: JsCatchClause): boolean {
  const pattern = clause.declaration?.binding
  return (
    pattern?.kind === "JS_IDENTIFIER_BINDING" &&
    (pattern.nameToken?.trim().startsWith("_") ?? false)
  )
}

export const noSilentCatch = defineRule({
  query: ast("JS_CATCH_CLAUSE", { semantic: true }),
  run(clause, context) {
    const body = clause.body
    if (body === undefined || body.statements.length === 0) return
    if (body.descendants(throws).length > 0) return
    if (markedUnused(clause)) return
    const bodyCalls = body.descendants(calls)
    if (bodyCalls.some((call) => isProcessExit(call.callee))) return
    if (!bodyCalls.some((call) => isLogCall(call.callee))) return
    if (readsError(clause, context.model)) return
    registerDiagnostic(clause, "warning", message)
  },
})
