// Reports catch clauses that log a message but drop the caught error and carry on.
import {
  type AnyJsExpression,
  ast,
  defineRule,
  type JsCatchClause,
  type JsIdentifierBinding,
  nodeKinds,
  registerDiagnostic,
  type SemanticModel,
} from "@biomejs/runtime/plugin"

const calls = nodeKinds("JS_CALL_EXPRESSION")
const throws = nodeKinds("JS_THROW_STATEMENT")
const identifierBindings = nodeKinds("JS_IDENTIFIER_BINDING")

const loggerObjects = new Set(["logger", "log"])
const loggerMethods = new Set(["error", "warn", "log"])
// Debug and info logs mark an expected miss, not a lost error.
const quietMethods = new Set(["debug", "info"])

const message =
  "aislop/noSilentCatch: this catch logs a message but drops the error. Pass the error to the log call, or rethrow it."

function identifierName(expression: AnyJsExpression | undefined): string | undefined {
  if (expression?.kind !== "JS_IDENTIFIER_EXPRESSION") return undefined
  return expression.name?.valueToken
}

function memberCall(
  callee: AnyJsExpression | undefined,
): { object: string; member: string } | undefined {
  if (callee?.kind !== "JS_STATIC_MEMBER_EXPRESSION") return undefined
  const object = identifierName(callee.object)
  const member = callee.member?.kind === "JS_NAME" ? callee.member.valueToken : undefined
  if (object === undefined || member === undefined) return undefined
  return { object, member }
}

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

function bindingNames(clause: JsCatchClause): JsIdentifierBinding[] {
  const pattern = clause.declaration?.binding
  if (pattern === undefined) return []
  return pattern.kind === "JS_IDENTIFIER_BINDING"
    ? [pattern]
    : [...pattern.descendants(identifierBindings)]
}

function readsError(names: JsIdentifierBinding[], model: SemanticModel): boolean {
  return names.some((name) => (model.asBinding(name)?.allReads().length ?? 0) > 0)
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
    if (readsError(bindingNames(clause), context.model)) return
    registerDiagnostic(clause, "warning", message)
  },
})
