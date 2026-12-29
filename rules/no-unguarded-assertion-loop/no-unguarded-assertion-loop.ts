import {
  type AnyJsAstNode,
  type AnyJsExpression,
  type AnyJsIdentifierReference,
  ast,
  defineRule,
  type JsComputedMemberExpression,
  type JsForOfStatement,
  type JsParenthesizedExpression,
  type JsStaticMemberExpression,
  nodeKinds,
  registerDiagnostic,
  type SemanticModel,
  type TsAsExpression,
  type TsNonNullAssertionExpression,
  type TsSatisfiesExpression,
} from "@biomejs/runtime/plugin"
import { functionScopeKinds } from "../shared/catch.ts"
import { memberCall, memberName, staticText } from "../shared/syntax.ts"

const message =
  "aislop/noUnguardedAssertionLoop: when this collection is empty, the loop skips its checks and the test still passes. Assert the exact number of items before the loop."

const testNames = new Set(["test", "it"])
const lengthNames = new Set(["length", "size"])
const equalityMatchers = new Set(["toBe", "toEqual", "toStrictEqual"])
const membershipMatchers = new Set(["toContain", "toContainEqual"])
const resizingMethods = new Set([
  "push",
  "pop",
  "shift",
  "unshift",
  "splice",
  "add",
  "set",
  "delete",
  "clear",
])
const reorderingMethods = new Set(["sort", "reverse", "fill", "copyWithin"])
const keyEscapes = /\\(?:x([\da-fA-F]{2})|u([\da-fA-F]{4})|u\{([\da-fA-F]+)\}|([\s\S]))/g
const controlEscapes = new Map([
  ["b", "\b"],
  ["f", "\f"],
  ["n", "\n"],
  ["r", "\r"],
  ["t", "\t"],
  ["v", "\v"],
  ["0", "\0"],
  ["\n", ""],
])
const nameUses = nodeKinds("JS_REFERENCE_IDENTIFIER", "JS_IDENTIFIER_ASSIGNMENT")
const identifierBindings = nodeKinds("JS_IDENTIFIER_BINDING")

type Wrapper =
  | JsParenthesizedExpression
  | TsNonNullAssertionExpression
  | TsAsExpression
  | TsSatisfiesExpression
type Collection = { root: AnyJsIdentifierReference; names: string[] }
type Assertion = {
  actual: AnyJsAstNode | undefined
  modifiers: string[]
  matcher: string
  expected: readonly AnyJsAstNode[]
}

function isWrapper(node: AnyJsAstNode | undefined): node is Wrapper {
  return (
    node?.kind === "JS_PARENTHESIZED_EXPRESSION" ||
    node?.kind === "TS_NON_NULL_ASSERTION_EXPRESSION" ||
    node?.kind === "TS_AS_EXPRESSION" ||
    node?.kind === "TS_SATISFIES_EXPRESSION"
  )
}

function unwrap(node: AnyJsAstNode | undefined): AnyJsAstNode | undefined {
  return isWrapper(node) ? unwrap(node.expression) : node
}

function isMember(
  node: AnyJsAstNode | undefined,
): node is JsStaticMemberExpression | JsComputedMemberExpression {
  return (
    node?.kind === "JS_STATIC_MEMBER_EXPRESSION" || node?.kind === "JS_COMPUTED_MEMBER_EXPRESSION"
  )
}

/** The value that a key's source text stands for, so that `"\x61"` and `"a"` are one key. */
function decodeKey(text: string): string {
  return text.replace(keyEscapes, (_escape, byte, unit, point, other) => {
    const code = byte ?? unit ?? point
    if (code === undefined) return controlEscapes.get(other) ?? other
    return String.fromCodePoint(Number.parseInt(code, 16))
  })
}

/** The key in `object.key` or `object[key]`, or undefined when only a run can tell it. */
function keyName(key: AnyJsAstNode | undefined): string | undefined {
  if (key?.kind === "JS_NUMBER_LITERAL_EXPRESSION") {
    return String(Number(key.valueToken?.replaceAll("_", "")))
  }
  const text = key?.kind === "JS_NAME" ? key.valueToken : staticText(key)
  return text === undefined ? undefined : decodeKey(text)
}

function readCollection(expression: AnyJsAstNode | undefined): Collection | undefined {
  const node = unwrap(expression)
  if (node?.kind === "JS_IDENTIFIER_EXPRESSION") {
    return node.name === undefined ? undefined : { root: node.name, names: [] }
  }
  if (!isMember(node)) return undefined
  const owner = readCollection(node.object)
  const name = keyName(node.member)
  if (owner === undefined || name === undefined) return undefined
  return { root: owner.root, names: [...owner.names, name] }
}

function collectionKey({ root, names }: Collection): string {
  return JSON.stringify([root.text, ...names])
}

function readAssertion(node: AnyJsAstNode | undefined): Assertion | undefined {
  if (node?.kind !== "JS_CALL_EXPRESSION") return undefined
  const matcher = memberName(node.callee)
  if (node.callee?.kind !== "JS_STATIC_MEMBER_EXPRESSION" || matcher === undefined) return undefined
  const modifiers: string[] = []
  let subject = node.callee.object
  while (subject?.kind === "JS_STATIC_MEMBER_EXPRESSION") {
    modifiers.push(memberName(subject) ?? "")
    subject = subject.object
  }
  if (subject?.kind !== "JS_CALL_EXPRESSION") return undefined
  const { callee } = subject
  if (callee?.kind !== "JS_IDENTIFIER_EXPRESSION" || callee.name?.valueToken !== "expect") {
    return undefined
  }
  const actual = subject.arguments?.args[0]
  return { actual, modifiers, matcher, expected: node.arguments?.args ?? [] }
}

/** True when `node` is called, directly or through wrappers as in `(rows.pop)()`. */
function isCalled(node: AnyJsAstNode): boolean {
  const { parent } = node
  return isWrapper(parent) ? isCalled(parent) : parent?.kind === "JS_CALL_EXPRESSION"
}

/** True when the use of a collection's root at `node` can change the size of `root.<names>`. */
function resizes(node: AnyJsAstNode | undefined, names: string[]): boolean {
  if (node?.kind === "JS_IDENTIFIER_ASSIGNMENT") return true
  const parent = node?.parent
  if (parent === undefined) return false
  if (parent.kind === "JS_IDENTIFIER_EXPRESSION" || isWrapper(parent)) {
    return resizes(parent, names)
  }
  const [next, ...rest] = names
  if (parent.kind === "JS_COMPUTED_MEMBER_ASSIGNMENT") {
    const written = next ?? "length"
    return (keyName(parent.member) ?? written) === written
  }
  if (parent.kind === "JS_STATIC_MEMBER_ASSIGNMENT") {
    return keyName(parent.member) === (next ?? "length")
  }
  const name = isMember(parent) ? keyName(parent.member) : undefined
  if (name === undefined) return false
  if (name === next) return resizes(parent, rest)
  // A changed list can hold another item at the same index, even when it keeps its size.
  const isIndex = next !== undefined && /^\d+$/.test(next)
  if ((next !== undefined && !isIndex) || !isCalled(parent)) return false
  return resizingMethods.has(name) || (isIndex && reorderingMethods.has(name))
}

// The scopes visible from one place form a single chain, so a name and a scope depth
// together tell a binding from another one that shadows it.
function scopeDepth(name: AnyJsIdentifierReference, model: SemanticModel): number | undefined {
  return model.binding(name)?.scope().ancestors().length
}

function changesSize(
  statement: AnyJsAstNode,
  { root, names }: Collection,
  model: SemanticModel,
): boolean {
  const depth = scopeDepth(root, model)
  return statement
    .descendants(nameUses)
    .some(
      (use) => use.text === root.text && scopeDepth(use, model) === depth && resizes(use, names),
    )
}

function constantValue(
  expression: AnyJsAstNode | undefined,
  model: SemanticModel,
): AnyJsAstNode | undefined {
  const node = unwrap(expression)
  if (node?.kind !== "JS_IDENTIFIER_EXPRESSION" || node.name === undefined) return node
  const binding = model.binding(node.name)
  const declarator = binding?.syntax().parent
  if (declarator?.kind !== "JS_VARIABLE_DECLARATOR") return undefined
  const declaration = declarator.parent?.parent
  if (declaration?.kind !== "JS_VARIABLE_DECLARATION" || declaration.kindToken !== "const") {
    return undefined
  }
  if (binding?.allReferences().some((use) => resizes(use.syntax(), []))) return undefined
  return unwrap(declarator.initializer?.expression)
}

function isFilledArray(expression: AnyJsAstNode | undefined, model: SemanticModel): boolean {
  const list = constantValue(expression, model)
  return (
    list?.kind === "JS_ARRAY_EXPRESSION" && list.elements.some((item) => item.kind !== "JS_SPREAD")
  )
}

function isEmptyArray(expression: AnyJsAstNode | undefined): boolean {
  const list = unwrap(expression)
  return list?.kind === "JS_ARRAY_EXPRESSION" && list.elements.length === 0
}

function numberValue(expression: AnyJsAstNode | undefined, model: SemanticModel): number {
  const node = constantValue(expression, model)
  if (node?.kind !== "JS_NUMBER_LITERAL_EXPRESSION") return Number.NaN
  return Number(node.valueToken?.replaceAll("_", ""))
}

function withoutMap(expression: AnyJsAstNode | undefined): AnyJsAstNode | undefined {
  const node = unwrap(expression)
  if (node?.kind !== "JS_CALL_EXPRESSION") return node
  const callee = unwrap(node.callee)
  return isMember(callee) && keyName(callee.member) === "map" ? callee.object : undefined
}

function provesItems(assertion: Assertion, model: SemanticModel): boolean {
  const { matcher, modifiers } = assertion
  const [expected] = assertion.expected
  if (modifiers.length > 0) {
    return modifiers.join() === "not" && matcher === "toEqual" && isEmptyArray(expected)
  }
  if (matcher === "toHaveLength") return numberValue(expected, model) > 0
  if (membershipMatchers.has(matcher)) return expected !== undefined
  return matcher !== "toBe" && equalityMatchers.has(matcher) && isFilledArray(expected, model)
}

function provesLength(assertion: Assertion, model: SemanticModel): boolean {
  if (assertion.modifiers.length > 0) return false
  const count = numberValue(assertion.expected[0], model)
  if (assertion.matcher === "toBeGreaterThan") return count >= 0
  return (
    count > 0 &&
    (equalityMatchers.has(assertion.matcher) || assertion.matcher === "toBeGreaterThanOrEqual")
  )
}

/** The collection that this statement proves to hold an item. */
function provenCollection(statement: AnyJsAstNode, model: SemanticModel): Collection | undefined {
  if (statement.kind !== "JS_EXPRESSION_STATEMENT") return undefined
  const checked = unwrap(statement.expression)
  const assertion = readAssertion(
    checked?.kind === "JS_AWAIT_EXPRESSION" ? unwrap(checked.argument) : checked,
  )
  if (assertion === undefined) return undefined
  const actual = unwrap(assertion.actual)
  if (
    isMember(actual) &&
    lengthNames.has(keyName(actual.member) ?? "") &&
    provesLength(assertion, model)
  ) {
    return readCollection(withoutMap(actual.object))
  }
  return provesItems(assertion, model) ? readCollection(withoutMap(actual)) : undefined
}

function checksItems(loop: JsForOfStatement, model: SemanticModel): boolean {
  if (loop.initializer?.kind !== "JS_FOR_VARIABLE_DECLARATION") return false
  const pattern = loop.initializer.declarator?.id
  if (pattern === undefined) return false
  const items =
    pattern.kind === "JS_IDENTIFIER_BINDING" ? [pattern] : pattern.descendants(identifierBindings)
  const names = new Set(items.map((item) => item.text))
  const [first] = items
  const depth = first && model.asBinding(first)?.scope().ancestors().length
  const readsItem = (node: AnyJsAstNode): boolean => {
    if (functionScopeKinds.has(node.kind)) return false
    if (node.kind !== "JS_REFERENCE_IDENTIFIER") return node.children().some(readsItem)
    return names.has(node.text) && scopeDepth(node, model) === depth
  }
  const hasItemCheck = (node: AnyJsAstNode): boolean => {
    if (functionScopeKinds.has(node.kind)) return false
    const assertion = readAssertion(node)
    if (assertion !== undefined) {
      const { actual, expected } = assertion
      if ((actual !== undefined && readsItem(actual)) || expected.some(readsItem)) return true
    }
    return node.children().some(hasItemCheck)
  }
  return loop.body !== undefined && hasItemCheck(loop.body)
}

function checkStatements(statements: readonly AnyJsAstNode[], model: SemanticModel): void {
  const proven = new Map<string, Collection>()
  for (const statement of statements) {
    if (statement.kind === "JS_FOR_OF_STATEMENT" && statement.awaitToken === undefined) {
      const collection = readCollection(statement.expression)
      const unguarded = collection !== undefined && !proven.has(collectionKey(collection))
      if (
        unguarded &&
        !isFilledArray(statement.expression, model) &&
        checksItems(statement, model)
      ) {
        registerDiagnostic(statement, "information", message)
      }
    }
    for (const [key, collection] of proven) {
      if (changesSize(statement, collection, model)) proven.delete(key)
    }
    const collection = provenCollection(statement, model)
    if (collection !== undefined && !changesSize(statement, collection, model)) {
      proven.set(collectionKey(collection), collection)
    }
  }
}

function isTestFunction(callee: AnyJsExpression | undefined): boolean {
  if (callee?.kind === "JS_IDENTIFIER_EXPRESSION") return testNames.has(callee.name?.text ?? "")
  const isTable = callee?.kind === "JS_TEMPLATE_EXPRESSION"
  if (!isTable && callee?.kind !== "JS_CALL_EXPRESSION") return false
  const each = memberCall(isTable ? callee.tag : callee.callee)
  return each?.member === "each" && testNames.has(each.object)
}

export const noUnguardedAssertionLoop = defineRule({
  query: ast("JS_CALL_EXPRESSION", { semantic: true }),
  run(call, context) {
    if (!isTestFunction(call.callee)) return
    for (const argument of call.arguments?.args ?? []) {
      const callback = unwrap(argument)
      if (
        callback?.kind !== "JS_ARROW_FUNCTION_EXPRESSION" &&
        callback?.kind !== "JS_FUNCTION_EXPRESSION"
      ) {
        continue
      }
      if (callback.body?.kind === "JS_FUNCTION_BODY") {
        checkStatements(callback.body.statements, context.model)
      }
    }
  },
})
