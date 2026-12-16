import {
  type AnyJsExpression,
  ast,
  defineRule,
  type JsBlockStatement,
  type JsCatchClause,
  type JsReturnStatement,
  nodeKinds,
  registerDiagnostic,
  type SemanticModel,
} from "@biomejs/runtime/plugin"

const throwStatements = nodeKinds("JS_THROW_STATEMENT")
const returnStatements = nodeKinds("JS_RETURN_STATEMENT")
const errorBindings = nodeKinds("JS_IDENTIFIER_BINDING")
const functionKinds = new Set([
  "JS_FUNCTION_DECLARATION",
  "JS_FUNCTION_EXPRESSION",
  "JS_ARROW_FUNCTION_EXPRESSION",
  "JS_METHOD_CLASS_MEMBER",
  "JS_METHOD_OBJECT_MEMBER",
  "JS_GETTER_CLASS_MEMBER",
  "JS_GETTER_OBJECT_MEMBER",
  "JS_SETTER_CLASS_MEMBER",
  "JS_SETTER_OBJECT_MEMBER",
  "JS_CONSTRUCTOR_CLASS_MEMBER",
])
const successFlags = new Set(["success", "ok"])
const successStatuses = new Set(["ok", "success"])

const message =
  "aislop/noCatchReportsSuccess: this catch drops the error and returns success. Return or rethrow the failure instead."

function unwrap(expression: AnyJsExpression | undefined): AnyJsExpression | undefined {
  let current = expression
  while (current?.kind === "JS_PARENTHESIZED_EXPRESSION") current = current.expression
  return current
}

function unquote(text: string | undefined): string | undefined {
  return text?.replace(/^(["'])(.*)\1$/, "$2")
}

function isLiteral(expression: AnyJsExpression | undefined, value: string): boolean {
  const node = unwrap(expression)
  return node?.kind === "JS_BOOLEAN_LITERAL_EXPRESSION" && node.valueToken === value
}

function reportsSuccess(expression: AnyJsExpression | undefined): boolean {
  const node = unwrap(expression)
  if (node?.kind !== "JS_OBJECT_EXPRESSION") return false
  return node.members.some((member) => {
    if (member.kind !== "JS_PROPERTY_OBJECT_MEMBER") return false
    if (member.name?.kind !== "JS_LITERAL_MEMBER_NAME") return false
    const name = unquote(member.name.value)
    if (name === undefined) return false
    if (successFlags.has(name)) return isLiteral(member.value, "true")
    const value = unwrap(member.value)
    return (
      name === "status" &&
      value?.kind === "JS_STRING_LITERAL_EXPRESSION" &&
      successStatuses.has(unquote(value.valueToken) ?? "")
    )
  })
}

// Returns that belong to this block, not to a function nested inside it.
function ownReturns(block: JsBlockStatement): JsReturnStatement[] {
  return block.descendants(returnStatements).filter((statement) => {
    for (const ancestor of statement.ancestors()) {
      if (ancestor.kind === block.kind && ancestor.text === block.text) return true
      if (functionKinds.has(ancestor.kind)) return false
    }
    return false
  })
}

function readsError(clause: JsCatchClause, model: SemanticModel): boolean {
  const pattern = clause.declaration?.binding
  if (pattern === undefined) return false
  const names =
    pattern.kind === "JS_IDENTIFIER_BINDING" ? [pattern] : pattern.descendants(errorBindings)
  return names.some((name) => (model.asBinding(name)?.allReads().length ?? 0) > 0)
}

// A predicate whose try block returns something other than `true`, such as `false` or a
// comparison, uses `return true` in the catch as an answer, not as a success report.
function isPredicate(clause: JsCatchClause): boolean {
  const tryBlock = clause.parent?.kind === "JS_TRY_STATEMENT" ? clause.parent.body : undefined
  if (tryBlock === undefined) return false
  return ownReturns(tryBlock).some(
    (statement) => statement.argument !== undefined && !isLiteral(statement.argument, "true"),
  )
}

export const noCatchReportsSuccess = defineRule({
  query: ast("JS_CATCH_CLAUSE", { semantic: true }),
  run(clause, context) {
    const body = clause.body
    if (body === undefined || body.descendants(throwStatements).length > 0) return
    if (readsError(clause, context.model)) return
    const returns = ownReturns(body)
    const success = returns.find((statement) => reportsSuccess(statement.argument))
    const plainTrue = returns.find((statement) => isLiteral(statement.argument, "true"))
    const hit = success ?? (isPredicate(clause) ? undefined : plainTrue)
    if (hit !== undefined) registerDiagnostic(hit, "warning", message)
  },
})
