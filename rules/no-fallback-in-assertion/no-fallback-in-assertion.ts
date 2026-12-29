import {
  type AnyJsAstNode,
  type AnyJsExpression,
  ast,
  defineRule,
  type JsIdentifierBinding,
  registerDiagnostic,
  type SemanticModel,
} from "@biomejs/runtime/plugin"
import { ungroup } from "../shared/syntax.ts"

const message =
  "aislop/noFallbackInAssertion: this assertion uses a fallback value, so it can pass on the fallback instead of the real value. Assert on the value itself, and test the missing case on its own."

const literalKinds = new Set([
  "JS_STRING_LITERAL_EXPRESSION",
  "JS_NUMBER_LITERAL_EXPRESSION",
  "JS_BOOLEAN_LITERAL_EXPRESSION",
  "JS_NULL_LITERAL_EXPRESSION",
  "JS_BIGINT_LITERAL_EXPRESSION",
])
const comparisons = new Set(["===", "!==", "==", "!=", "<", "<=", ">", ">="])

type Assertion = { fallback?: AnyJsAstNode }

function isLiteral(node: AnyJsAstNode | undefined): boolean {
  return node !== undefined && literalKinds.has(node.kind)
}

function isExpect(node: AnyJsAstNode | undefined): boolean {
  return node?.kind === "JS_IDENTIFIER_EXPRESSION" && node.name?.valueToken === "expect"
}

function isMatcher(callee: AnyJsExpression | undefined): boolean {
  let node = callee
  for (let depth = 0; depth < 3 && node?.kind === "JS_STATIC_MEMBER_EXPRESSION"; depth += 1) {
    node = node.object
  }
  if (node === callee || node?.kind !== "JS_CALL_EXPRESSION") return false
  const plainCall = node.typeArguments === undefined && node.optionalChainToken === undefined
  return plainCall && isExpect(node.callee)
}

function isAssertion(node: AnyJsAstNode): boolean {
  return node.kind === "JS_CALL_EXPRESSION" && (isExpect(node.callee) || isMatcher(node.callee))
}

function isFallback(node: AnyJsAstNode): boolean {
  if (node.kind === "JS_LOGICAL_EXPRESSION") return node.operatorToken === "??"
  if (node.kind !== "JS_CONDITIONAL_EXPRESSION") return false
  return isLiteral(node.consequent) || isLiteral(node.alternate)
}

function withoutAsConst(expression: AnyJsAstNode | undefined): AnyJsAstNode | undefined {
  if (expression?.kind === "JS_PARENTHESIZED_EXPRESSION") {
    return withoutAsConst(expression.expression)
  }
  if (
    expression?.kind !== "TS_AS_EXPRESSION" &&
    expression?.kind !== "TS_TYPE_ASSERTION_EXPRESSION"
  ) {
    return expression
  }
  return expression.ty?.text === "const" ? withoutAsConst(expression.expression) : expression
}

/** The first `count` items of an inline list, by default all, or undefined with a spread in them. */
function fixedItems(
  expression: AnyJsAstNode | undefined,
  count?: number,
): AnyJsAstNode[] | undefined {
  const list = withoutAsConst(expression)
  if (list?.kind !== "JS_ARRAY_EXPRESSION") return undefined
  const items = [...list.elements].slice(0, count)
  return items.some((item) => item.kind === "JS_SPREAD") ? undefined : items
}

function declaredName(
  expression: AnyJsExpression | undefined,
  model: SemanticModel,
): JsIdentifierBinding | undefined {
  const use = ungroup(expression)
  if (use?.kind !== "JS_IDENTIFIER_EXPRESSION" || use.name === undefined) return undefined
  const name = model.binding(use.name)?.syntax()
  return name?.kind === "JS_IDENTIFIER_BINDING" ? name : undefined
}

function isCaseValue(expression: AnyJsExpression | undefined, model: SemanticModel): boolean {
  const name = declaredName(expression, model)
  const element = name?.parent
  const tuple =
    element?.kind === "JS_ARRAY_BINDING_PATTERN_ELEMENT" ? element.parent?.parent : undefined
  const declaration = (tuple ?? name)?.parent?.parent
  if (declaration?.kind !== "JS_FOR_VARIABLE_DECLARATION") return false
  const loop = declaration.parent
  if (declaration.kindToken !== "const" || loop?.kind !== "JS_FOR_OF_STATEMENT") return false
  const rows = fixedItems(loop.expression)
  if (rows === undefined) return false
  if (tuple?.kind !== "JS_ARRAY_BINDING_PATTERN") {
    return rows.every((row) => isLiteral(withoutAsConst(row)))
  }
  const slot = tuple.elements.findIndex(
    (item) =>
      item.kind === "JS_ARRAY_BINDING_PATTERN_ELEMENT" &&
      item.pattern?.kind === "JS_IDENTIFIER_BINDING" &&
      item.pattern.nameToken === name?.nameToken,
  )
  return rows.every((row) => isLiteral(withoutAsConst(fixedItems(row, slot + 1)?.[slot])))
}

function comparesCaseValue(expression: AnyJsExpression | undefined, model: SemanticModel): boolean {
  const comparison = ungroup(expression)
  if (comparison?.kind !== "JS_BINARY_EXPRESSION") return false
  if (!comparisons.has(comparison.operatorToken ?? "")) return false
  const { left, right } = comparison
  if (isLiteral(withoutAsConst(right))) return isCaseValue(left, model)
  return isLiteral(withoutAsConst(left)) && isCaseValue(right, model)
}

function isFixedSelector(test: AnyJsExpression | undefined, model: SemanticModel): boolean {
  if (isCaseValue(test, model) || comparesCaseValue(test, model)) return true
  const declarator = declaredName(test, model)?.parent
  if (declarator?.kind !== "JS_VARIABLE_DECLARATOR") return false
  const declaration = declarator.parent?.parent
  if (declaration?.kind !== "JS_VARIABLE_DECLARATION" || declaration.kindToken !== "const") {
    return false
  }
  return comparesCaseValue(declarator.initializer?.expression, model)
}

function isFixedExpectation(node: AnyJsAstNode, model: SemanticModel): boolean {
  if (node.kind !== "JS_CONDITIONAL_EXPRESSION") return false
  if (![node.consequent, node.alternate].map(withoutAsConst).every(isLiteral)) return false
  let list = node.parent
  while (list?.kind === "JS_PARENTHESIZED_EXPRESSION") list = list.parent
  const call = list?.kind === "JS_CALL_ARGUMENT_LIST" ? list.parent?.parent : undefined
  if (call?.kind !== "JS_CALL_EXPRESSION" || !isMatcher(call.callee)) return false
  return isFixedSelector(node.test, model)
}

/** The list around a fallback that is its only item, so that the span holds a trailing comma. */
function reportedNode(fallback: AnyJsAstNode): AnyJsAstNode {
  const list = fallback.parent
  const isList = list?.kind === "JS_CALL_ARGUMENT_LIST" || list?.kind === "JS_ARRAY_ELEMENT_LIST"
  return isList && list.children().length === 1 ? list : fallback
}

/** Lists the assertions in `node`, each with the first fallback in its own arguments. */
function readAssertions(
  node: AnyJsAstNode,
  model: SemanticModel,
  open: Assertion[] = [],
): Assertion[] {
  const isCallback =
    node.kind === "JS_ARROW_FUNCTION_EXPRESSION" || node.kind === "JS_FUNCTION_EXPRESSION"
  const around = isCallback ? [] : open
  if (isFallback(node) && !isFixedExpectation(node, model)) {
    for (const assertion of around) assertion.fallback ??= node
  }
  const own: Assertion[] = isAssertion(node) ? [{}] : []
  const nested = node.children().flatMap((child) => {
    const isArguments = child.kind === "JS_CALL_ARGUMENTS"
    return readAssertions(child, model, isArguments ? [...around, ...own] : around)
  })
  return [...own, ...nested]
}

export const noFallbackInAssertion = defineRule({
  query: ast("JS_CALL_EXPRESSION", { semantic: true }),
  run(call, context) {
    if (!isAssertion(call) || call.ancestors().some(isAssertion)) return
    // Nested assertions can share a fallback. It is reported again only after another one.
    let last: AnyJsAstNode | undefined
    for (const { fallback } of readAssertions(call, context.model)) {
      if (fallback === undefined || fallback === last) continue
      registerDiagnostic(reportedNode(fallback), "warning", message)
      last = fallback
    }
  },
})
