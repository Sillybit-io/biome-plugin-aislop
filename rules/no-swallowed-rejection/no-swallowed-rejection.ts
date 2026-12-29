import {
  type AnyJsAstNode,
  type AnyJsExpression,
  ast,
  defineRule,
  type JsCallExpression,
  registerDiagnostic,
  type SemanticModel,
} from "@biomejs/runtime/plugin"
import { functionScopeKinds } from "../shared/catch.ts"
import { isMember, propertyName, readAssertion, ungroup, unwrap } from "../shared/syntax.ts"

const message =
  "aislop/noSwallowedRejection: this catch turns a rejection into an empty value and drops the error. Handle or log the error, or let it reject."

const rejectionModifiers = new Set(["rejects", "not,rejects"])
// Every object has these two methods, so awaiting them checks nothing.
const matcherName = /^to(?!String$|LocaleString$)[A-Z]/

type StandaloneCatch = { call: JsCallExpression; promise: string; awaited: boolean }

function isEmptyValue(expression: AnyJsExpression | undefined): boolean {
  const value = ungroup(expression)
  switch (value?.kind) {
    case "JS_ARRAY_EXPRESSION":
      return value.elements.length === 0
    case "JS_OBJECT_EXPRESSION":
      return value.members.length === 0
    case "JS_TEMPLATE_EXPRESSION":
      return value.tag === undefined && value.elements.length === 0
    case "JS_STRING_LITERAL_EXPRESSION":
      return value.valueToken?.length === 2
    case "JS_BOOLEAN_LITERAL_EXPRESSION":
      return value.valueToken === "false"
    case "JS_NULL_LITERAL_EXPRESSION":
      return true
    default:
      return identifierName(value) === "undefined"
  }
}

function identifierName(expression: AnyJsAstNode | undefined): string | undefined {
  return expression?.kind === "JS_IDENTIFIER_EXPRESSION" ? expression.name?.valueToken : undefined
}

function swallows(call: JsCallExpression): boolean {
  if (propertyName(ungroup(call.callee)) !== "catch") return false
  const [callback, ...rest] = call.arguments?.args ?? []
  if (callback === undefined || callback.kind === "JS_SPREAD" || rest.length > 0) return false
  const arrow = ungroup(callback)
  if (arrow?.kind !== "JS_ARROW_FUNCTION_EXPRESSION" || arrow.body === undefined) return false
  return arrow.body.kind !== "JS_FUNCTION_BODY" && isEmptyValue(arrow.body)
}

/** The swallowing catch on a plain name whose value the statement drops, awaited or not. */
function standaloneCatch(statement: AnyJsAstNode | undefined): StandaloneCatch | undefined {
  if (statement?.kind !== "JS_EXPRESSION_STATEMENT") return undefined
  let call = ungroup(statement.expression)
  const awaited = call?.kind === "JS_AWAIT_EXPRESSION"
  if (call?.kind === "JS_AWAIT_EXPRESSION") call = ungroup(call.argument)
  else if (call?.kind === "JS_UNARY_EXPRESSION" && call.operatorToken === "void") {
    call = ungroup(call.argument)
  }
  if (call?.kind !== "JS_CALL_EXPRESSION" || !swallows(call)) return undefined
  const method = ungroup(call.callee)
  if (!isMember(method)) return undefined
  const promise = identifierName(unwrap(method.object))
  return promise === undefined ? undefined : { call, promise, awaited }
}

/** True when `call` is the standalone catch of a statement that the list walk judges. */
function judgedInList(call: JsCallExpression): boolean {
  let node = call.parent
  while (
    node?.kind === "JS_PARENTHESIZED_EXPRESSION" ||
    node?.kind === "JS_AWAIT_EXPRESSION" ||
    node?.kind === "JS_UNARY_EXPRESSION"
  ) {
    node = node.parent
  }
  return node?.parent?.kind === "JS_STATEMENT_LIST" && standaloneCatch(node) !== undefined
}

function constantNames(statement: AnyJsAstNode, model: SemanticModel): string[] {
  const declaration = statement.kind === "JS_VARIABLE_STATEMENT" ? statement.declaration : undefined
  if (declaration?.kindToken !== "const") return []
  return declaration.declarators.flatMap(({ id }) => {
    if (id?.kind !== "JS_IDENTIFIER_BINDING" || id.nameToken === undefined) return []
    return model.asBinding(id)?.allWrites().length === 0 ? [id.nameToken] : []
  })
}

/** Counts the returns under `node` that do not belong to a nested function. */
function returnCount(node: AnyJsAstNode): number {
  if (functionScopeKinds.has(node.kind)) return 0
  const own = node.kind === "JS_RETURN_STATEMENT" ? 1 : 0
  return node.children().reduce((total, child) => total + returnCount(child), own)
}

/** True when the function's only return is its last statement, `return <promise>`. */
function returnsPromise(list: AnyJsAstNode, promise: string): boolean {
  if (list.parent?.kind !== "JS_FUNCTION_BODY") return false
  const last = list.children().at(-1)
  if (last?.kind !== "JS_RETURN_STATEMENT") return false
  return identifierName(unwrap(last.argument)) === promise && returnCount(list) === 1
}

/** True for `await expect(<promise>).rejects.<matcher>(...)` and `.rejects.not.<matcher>(...)`. */
function assertsRejection(statement: AnyJsAstNode | undefined, promise: string): boolean {
  if (statement?.kind !== "JS_EXPRESSION_STATEMENT") return false
  const wait = unwrap(statement.expression)
  const assertion = wait?.kind === "JS_AWAIT_EXPRESSION" ? readAssertion(wait.argument) : undefined
  if (assertion === undefined || !matcherName.test(assertion.matcher)) return false
  if (!rejectionModifiers.has(assertion.modifiers.join())) return false
  return identifierName(unwrap(assertion.actual)) === promise
}

// One statement list is one lexical scope, so a name declared and used directly in it is
// the same binding each time.
function checkList(list: AnyJsAstNode, model: SemanticModel): void {
  const constants = new Set<string>()
  const statements = list.children()
  for (const [index, statement] of statements.entries()) {
    for (const name of constantNames(statement, model)) constants.add(name)
    const found = standaloneCatch(statement)
    if (found === undefined) continue
    const { call, promise, awaited } = found
    const observed =
      returnsPromise(list, promise) || (awaited && assertsRejection(statements[index + 1], promise))
    if (!observed || !constants.has(promise)) registerDiagnostic(call, "warning", message)
  }
}

export const noSwallowedRejection = defineRule({
  query: ast("JS_CALL_EXPRESSION", "JS_STATEMENT_LIST", { semantic: true }),
  run(node, context) {
    if (node.kind === "JS_STATEMENT_LIST") checkList(node, context.model)
    else if (swallows(node) && !judgedInList(node)) registerDiagnostic(node, "warning", message)
  },
})
