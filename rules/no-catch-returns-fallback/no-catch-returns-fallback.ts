import {
  type AnyJsAstNode,
  type AnyJsExpression,
  ast,
  defineRule,
  type JsBlockStatement,
  type JsCatchClause,
  nodeKinds,
  registerDiagnostic,
} from "@biomejs/runtime/plugin"
import { functionScopeKinds, ownReturns, readsError } from "../shared/catch.ts"
import { memberCall } from "../shared/syntax.ts"

const calls = nodeKinds("JS_CALL_EXPRESSION")
const throws = nodeKinds("JS_THROW_STATEMENT")
const newExpressions = nodeKinds("JS_NEW_EXPRESSION")

const loggerObjects = new Set(["logger", "log"])
const loggerMethods = new Set(["error", "warn", "log", "debug", "info"])

const message =
  "aislop/noCatchReturnsFallback: this catch drops the error and returns an empty value. Log or rethrow the error, or return a failure the caller can see."

function unwrap(expression: AnyJsExpression | undefined): AnyJsExpression | undefined {
  let current = expression
  while (current?.kind === "JS_PARENTHESIZED_EXPRESSION") current = current.expression
  return current
}

function isEmptyValue(expression: AnyJsExpression | undefined): boolean {
  const node = unwrap(expression)
  switch (node?.kind) {
    case "JS_IDENTIFIER_EXPRESSION":
      return node.name?.valueToken === "undefined"
    case "JS_NULL_LITERAL_EXPRESSION":
      return true
    case "JS_BOOLEAN_LITERAL_EXPRESSION":
      return node.valueToken === "false"
    case "JS_STRING_LITERAL_EXPRESSION":
      return node.valueToken === '""' || node.valueToken === "''"
    case "JS_TEMPLATE_EXPRESSION":
      return node.tag === undefined && node.elements.length === 0
    case "JS_ARRAY_EXPRESSION":
      return node.elements.length === 0
    case "JS_OBJECT_EXPRESSION":
      return node.members.length === 0
    default:
      return false
  }
}

function isLogCall(callee: AnyJsExpression | undefined): boolean {
  const call = memberCall(callee, { literalKeys: true })
  if (call === undefined) return false
  if (call.object === "console") return true
  return loggerObjects.has(call.object) && loggerMethods.has(call.member)
}

// A function written inside the catch runs there only when it is passed to a call or
// called where it stands; a callback kept in a variable may never run.
function runsInPlace(fn: AnyJsAstNode): boolean {
  let parent = fn.parent
  while (parent?.kind === "JS_PARENTHESIZED_EXPRESSION") parent = parent.parent
  return parent?.kind === "JS_CALL_ARGUMENT_LIST" || parent?.kind === "JS_CALL_EXPRESSION"
}

/** True when the catch body itself makes a logging call. */
function logs(body: JsBlockStatement): boolean {
  return body.descendants(calls).some((call) => {
    if (!isLogCall(call.callee)) return false
    for (const ancestor of call.ancestors()) {
      if (ancestor.kind === body.kind && ancestor.text === body.text) return true
      if (functionScopeKinds.has(ancestor.kind) && !runsInPlace(ancestor)) return false
    }
    return false
  })
}

// Parsing a URL or JSON throws on bad input, so an empty value there answers "not valid".
function guardsParse(block: AnyJsAstNode): boolean {
  const parsesJson = block.descendants(calls).some((call) => {
    const callee = memberCall(call.callee, { literalKeys: true })
    return callee?.object === "JSON" && callee.member === "parse"
  })
  if (parsesJson) return true
  return block.descendants(newExpressions).some((expression) => {
    const callee = expression.callee
    return callee?.kind === "JS_IDENTIFIER_EXPRESSION" && callee.name?.valueToken === "URL"
  })
}

function tryBlock(clause: JsCatchClause): AnyJsAstNode | undefined {
  const statement = clause.parent
  if (statement?.kind === "JS_TRY_STATEMENT" || statement?.kind === "JS_TRY_FINALLY_STATEMENT") {
    return statement.body
  }
  return undefined
}

export const noCatchReturnsFallback = defineRule({
  query: ast("JS_CATCH_CLAUSE", { semantic: true }),
  run(clause, context) {
    const body = clause.body
    if (body === undefined || body.descendants(throws).length > 0) return
    if (readsError(clause, context.model)) return
    if (logs(body)) return
    const guarded = tryBlock(clause)
    if (guarded !== undefined && guardsParse(guarded)) return
    const hit = ownReturns(body).find((statement) => isEmptyValue(statement.argument))
    if (hit !== undefined) registerDiagnostic(hit, "warning", message)
  },
})
