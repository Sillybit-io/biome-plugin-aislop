import {
  type AnyJsAstNode,
  type AnyJsExpression,
  ast,
  defineRule,
  type JsCatchClause,
  nodeKinds,
  registerDiagnostic,
  type SemanticModel,
} from "@biomejs/runtime/plugin"
import { functionScopeKinds, ownReturns, readsError } from "../shared/catch.ts"
import { memberCall, memberName, ungroup } from "../shared/syntax.ts"

const calls = nodeKinds("JS_CALL_EXPRESSION")
const throws = nodeKinds("JS_THROW_STATEMENT")
const newExpressions = nodeKinds("JS_NEW_EXPRESSION")

const loggerObjects = new Set(["logger", "log"])
const loggerMethods = new Set(["error", "warn", "log", "debug", "info"])
// Array methods that call their callback before they return.
const callingMethods = new Set([
  "every",
  "filter",
  "find",
  "findIndex",
  "findLast",
  "findLastIndex",
  "flatMap",
  "forEach",
  "map",
  "reduce",
  "reduceRight",
  "some",
])
// A local function called through a chain longer than this counts as never called.
const maxCallDepth = 3

const message =
  "aislop/noCatchReturnsFallback: this catch drops the error and returns an empty value. Log or rethrow the error, or return a failure the caller can see."

function isEmptyValue(expression: AnyJsExpression | undefined): boolean {
  const node = ungroup(expression)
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
  const call = memberCall(callee, { loose: true })
  if (call === undefined) return false
  if (call.object === "console") return true
  return loggerObjects.has(call.object) && loggerMethods.has(call.member)
}

function parentOutsideGroups(node: AnyJsAstNode): AnyJsAstNode | undefined {
  let parent = node.parent
  while (parent?.kind === "JS_PARENTHESIZED_EXPRESSION") parent = parent.parent
  return parent
}

/** The name a function is declared or stored under, as in `function f` or `const f = () => …`. */
function boundName(fn: AnyJsAstNode): AnyJsAstNode | undefined {
  if (fn.kind === "JS_FUNCTION_DECLARATION") return fn.id
  const clause = parentOutsideGroups(fn)
  const declarator = clause?.kind === "JS_INITIALIZER_CLAUSE" ? clause.parent : undefined
  if (declarator?.kind !== "JS_VARIABLE_DECLARATOR") return undefined
  return declarator.id?.kind === "JS_IDENTIFIER_BINDING" ? declarator.id : undefined
}

type Scan = { block: AnyJsAstNode; model: SemanticModel }

// A function inside the block runs with it only when called where it stands, passed to an
// array method that calls it, or stored under a name the block calls. A callback handed to
// any other call, such as `queue.push`, may never run.
function called(fn: AnyJsAstNode, scan: Scan, depth: number): boolean {
  const parent = parentOutsideGroups(fn)
  if (parent?.kind === "JS_CALL_EXPRESSION") return true
  if (parent?.kind === "JS_CALL_ARGUMENT_LIST") {
    const call = parent.parent?.parent
    return (
      call?.kind === "JS_CALL_EXPRESSION" &&
      callingMethods.has(memberName(ungroup(call.callee)) ?? "")
    )
  }
  const name = boundName(fn)
  if (name?.kind !== "JS_IDENTIFIER_BINDING" || depth >= maxCallDepth) return false
  const reads = scan.model.asBinding(name)?.allReads() ?? []
  return reads.some((read) => {
    const expression = read.syntax().parent
    if (expression === undefined) return false
    const call = parentOutsideGroups(expression)
    return call?.kind === "JS_CALL_EXPRESSION" && runs(call, scan, depth + 1)
  })
}

/** True when `node` runs each time the block runs, not only inside a function kept for later. */
function runs(node: AnyJsAstNode, scan: Scan, depth = 0): boolean {
  for (const ancestor of node.ancestors()) {
    if (ancestor.kind === scan.block.kind && ancestor.text === scan.block.text) return true
    if (functionScopeKinds.has(ancestor.kind) && !called(ancestor, scan, depth)) return false
  }
  return false
}

// Parsing a URL or JSON throws on bad input, so an empty value there answers "not valid".
function guardsParse(scan: Scan): boolean {
  const parsesJson = scan.block.descendants(calls).some((call) => {
    const callee = memberCall(call.callee, { loose: true })
    return callee?.object === "JSON" && callee.member === "parse" && runs(call, scan)
  })
  if (parsesJson) return true
  return scan.block.descendants(newExpressions).some((expression) => {
    const callee = expression.callee
    const isUrl = callee?.kind === "JS_IDENTIFIER_EXPRESSION" && callee.name?.valueToken === "URL"
    return isUrl && runs(expression, scan)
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
    if (body === undefined) return
    const inCatch = { block: body, model: context.model }
    if (body.descendants(throws).some((statement) => runs(statement, inCatch))) return
    if (readsError(clause, context.model)) return
    const logs = body
      .descendants(calls)
      .some((call) => isLogCall(call.callee) && runs(call, inCatch))
    if (logs) return
    const guarded = tryBlock(clause)
    if (guarded !== undefined && guardsParse({ block: guarded, model: context.model })) return
    const hit = ownReturns(body).find((statement) => isEmptyValue(statement.argument))
    if (hit !== undefined) registerDiagnostic(hit, "warning", message)
  },
})
