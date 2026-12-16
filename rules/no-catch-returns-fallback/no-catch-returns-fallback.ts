import {
  type AnyJsAstNode,
  type AnyJsExpression,
  ast,
  defineRule,
  nodeKinds,
  registerDiagnostic,
  type SemanticModel,
} from "@biomejs/runtime/plugin"
import { functionScopeKinds, ownReturns, readsError, tryBody } from "../shared/catch.ts"
import { memberCall, propertyName, ungroup } from "../shared/syntax.ts"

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
const directCalls = new Set(["call", "apply"])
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

/** `node` with every group around it, as it stands among its parent's children. */
function outerGroup(node: AnyJsAstNode): AnyJsAstNode {
  let current = node
  while (current.parent?.kind === "JS_PARENTHESIZED_EXPRESSION") current = current.parent
  return current
}

/** The name a function is declared or stored under, as in `function f` or `const f = () => …`. */
function boundName(fn: AnyJsAstNode): AnyJsAstNode | undefined {
  if (fn.kind === "JS_FUNCTION_DECLARATION") return fn.id
  const clause = outerGroup(fn).parent
  const declarator = clause?.kind === "JS_INITIALIZER_CLAUSE" ? clause.parent : undefined
  if (declarator?.kind !== "JS_VARIABLE_DECLARATOR") return undefined
  return declarator.id?.kind === "JS_IDENTIFIER_BINDING" ? declarator.id : undefined
}

// The call that runs the function `node` gives: one that calls it where it stands or through
// `.call` or `.apply`, or an array method that takes it as the callback, its first argument.
function callerOf(node: AnyJsAstNode): AnyJsAstNode | undefined {
  const outer = outerGroup(node)
  const parent = outer.parent
  if (parent?.kind === "JS_CALL_EXPRESSION") return parent
  if (directCalls.has(propertyName(parent) ?? "")) {
    const call = parent === undefined ? undefined : outerGroup(parent).parent
    return call?.kind === "JS_CALL_EXPRESSION" ? call : undefined
  }
  const call = parent?.kind === "JS_CALL_ARGUMENT_LIST" ? parent.parent?.parent : undefined
  if (call?.kind !== "JS_CALL_EXPRESSION") return undefined
  if (!callingMethods.has(propertyName(ungroup(call.callee)) ?? "")) return undefined
  return call.arguments?.args[0]?.text.trim() === outer.text.trim() ? call : undefined
}

type Scan = { block: AnyJsAstNode; model: SemanticModel }

// A function inside the block runs with it only when a call runs it where it stands, or when
// it is stored under a name and a call that runs with the block runs that name.
function called(fn: AnyJsAstNode, scan: Scan, depth: number): boolean {
  if (callerOf(fn) !== undefined) return true
  const name = boundName(fn)
  if (name?.kind !== "JS_IDENTIFIER_BINDING" || depth >= maxCallDepth) return false
  const reads = scan.model.asBinding(name)?.allReads() ?? []
  return reads.some((read) => {
    const expression = read.syntax().parent
    const call = expression === undefined ? undefined : callerOf(expression)
    return call !== undefined && runs(call, scan, depth + 1)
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
    const callee = ungroup(expression.callee)
    const isUrl = callee?.kind === "JS_IDENTIFIER_EXPRESSION" && callee.name?.valueToken === "URL"
    return isUrl && runs(expression, scan)
  })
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
    const guarded = tryBody(clause)
    if (guarded !== undefined && guardsParse({ block: guarded, model: context.model })) return
    const hit = ownReturns(body).find((statement) => isEmptyValue(statement.argument))
    if (hit !== undefined) registerDiagnostic(hit, "warning", message)
  },
})
