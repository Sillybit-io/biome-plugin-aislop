// Reports a global fetch whose response body is read in a function that never checks .ok or .status.
import {
  type AnyJsAstNode,
  type AnyJsExpression,
  ast,
  defineRule,
  type JsCallExpression,
  nodeKinds,
  registerDiagnostic,
  type SemanticModel,
} from "@biomejs/runtime/plugin"
import { enclosingScope, functionKinds, memberName } from "../shared/syntax.ts"

const memberReads = nodeKinds("JS_STATIC_MEMBER_EXPRESSION")
const identifierBindings = nodeKinds("JS_IDENTIFIER_BINDING")
const bodyReaders = new Set(["json", "text", "blob", "arrayBuffer"])
const statusChecks = new Set(["ok", "status"])

const message =
  "aislop/noUncheckedFetchResponse: this fetch response body is read without checking the HTTP status. Check res.ok or res.status before reading it."

// Climbs past `await` and parentheses to the node that uses the value.
function consumer(node: AnyJsAstNode): AnyJsAstNode | undefined {
  let parent = node.parent
  while (parent?.kind === "JS_AWAIT_EXPRESSION" || parent?.kind === "JS_PARENTHESIZED_EXPRESSION") {
    parent = parent.parent
  }
  return parent
}

// True when `node` is the object of a `.json()`, `.text()`, `.blob()` or `.arrayBuffer()` call.
function readsBody(node: AnyJsAstNode): boolean {
  const member = consumer(node)
  return bodyReaders.has(memberName(member) ?? "") && member?.parent?.kind === "JS_CALL_EXPRESSION"
}

function bindingReadsBody(binding: AnyJsAstNode | undefined, model: SemanticModel): boolean {
  if (binding?.kind !== "JS_IDENTIFIER_BINDING") return false
  const reads = model.asBinding(binding)?.allReads() ?? []
  return reads.some((read) => {
    const expression = read.syntax().parent
    return expression?.kind === "JS_IDENTIFIER_EXPRESSION" && readsBody(expression)
  })
}

function thenCallbackBinding(member: AnyJsAstNode): AnyJsAstNode | undefined {
  const call = member.parent
  if (memberName(member) !== "then" || call?.kind !== "JS_CALL_EXPRESSION") return undefined
  const callback = call.arguments?.args[0]
  if (callback === undefined || !functionKinds.has(callback.kind)) return undefined
  return callback.descendants(identifierBindings)[0]
}

function responseBodyRead(call: JsCallExpression, model: SemanticModel): boolean {
  if (readsBody(call)) return true
  const user = consumer(call)
  if (user === undefined) return false
  if (user.kind === "JS_INITIALIZER_CLAUSE" && user.parent?.kind === "JS_VARIABLE_DECLARATOR") {
    return bindingReadsBody(user.parent.id, model)
  }
  return bindingReadsBody(thenCallbackBinding(user), model)
}

function isGlobalFetch(callee: AnyJsExpression | undefined, model: SemanticModel): boolean {
  if (callee?.kind !== "JS_IDENTIFIER_EXPRESSION" || callee.name === undefined) return false
  return callee.name.valueToken === "fetch" && model.binding(callee.name) === undefined
}

function checksStatus(scope: AnyJsAstNode): boolean {
  return scope.descendants(memberReads).some((member) => statusChecks.has(memberName(member) ?? ""))
}

export const noUncheckedFetchResponse = defineRule({
  query: ast("JS_CALL_EXPRESSION", { semantic: true }),
  run(call, context) {
    if (!isGlobalFetch(call.callee, context.model)) return
    if (!responseBodyRead(call, context.model)) return
    const scope = enclosingScope(call)
    if (scope === undefined || checksStatus(scope)) return
    registerDiagnostic(call, "warning", message)
  },
})
