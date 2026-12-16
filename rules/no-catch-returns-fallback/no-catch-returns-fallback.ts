import {
  type AnyJsAstNode,
  type AnyJsExpression,
  ast,
  defineRule,
  type JsCatchClause,
  nodeKinds,
  registerDiagnostic,
} from "@biomejs/runtime/plugin"
import { ownReturns, readsError } from "../shared/catch.ts"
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
    case "JS_ARRAY_EXPRESSION":
      return node.elements.length === 0
    case "JS_OBJECT_EXPRESSION":
      return node.members.length === 0
    default:
      return false
  }
}

function isLogCall(callee: AnyJsExpression | undefined): boolean {
  const call = memberCall(callee)
  if (call === undefined) return false
  if (call.object === "console") return true
  return loggerObjects.has(call.object) && loggerMethods.has(call.member)
}

// Parsing a URL or JSON throws on bad input, so an empty value there answers "not valid".
function guardsParse(block: AnyJsAstNode): boolean {
  const parsesJson = block.descendants(calls).some((call) => {
    const callee = memberCall(call.callee)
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
    if (body.descendants(calls).some((call) => isLogCall(call.callee))) return
    const guarded = tryBlock(clause)
    if (guarded !== undefined && guardsParse(guarded)) return
    const hit = ownReturns(body).find((statement) => isEmptyValue(statement.argument))
    if (hit !== undefined) registerDiagnostic(hit, "warning", message)
  },
})
