import {
  type AnyJsAstNode,
  type AnyJsExpression,
  type AnyJsIdentifierReference,
  type AnyJsObjectMember,
  ast,
  defineRule,
  type JsCallExpression,
  type JsForOfStatement,
  nodeKinds,
  registerDiagnostic,
  type SemanticModel,
} from "@biomejs/runtime/plugin"
import { functionScopeKinds } from "../shared/catch.ts"
import {
  isMember,
  isWrapper,
  memberCall,
  numericValue,
  readAssertion,
  staticText,
  unwrap,
} from "../shared/syntax.ts"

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
/** These change the list in place and return it. */
const reorderingMethods = new Set(["sort", "reverse", "fill", "copyWithin"])
const borrowingMethods = new Set(["call", "apply"])
const keyWriters = new Set(["Object.defineProperty", "Reflect.defineProperty", "Reflect.set"])
const objectWriters = new Set(["Object.assign", "Object.defineProperties"])
const lookupMethods = new Set(["at", "find", "findLast", "pop", "shift"])
const listMethods = new Set([
  "map",
  "filter",
  "slice",
  "flat",
  "flatMap",
  "sort",
  "reverse",
  "toSorted",
  "toReversed",
])
const indexKey = /^\d+$/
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

type Collection = { root: AnyJsIdentifierReference; names: string[] }
type Assertion = NonNullable<ReturnType<typeof readAssertion>>
/** A direct statement of a test, seen through the statements that can run before it. */
type Place = { model: SemanticModel; earlier: readonly AnyJsAstNode[] }
/** What an expression reads from an empty collection; `?.` skips the rest of its chain. */
type EmptyRead = "list" | "missing" | "skipped" | "other"

/** The value that a key's source text stands for, so that `"\x61"` and `"a"` are one key. */
function decodeKey(text: string): string {
  return text.replace(keyEscapes, (_escape, byte, unit, point, other) => {
    const code = byte ?? unit ?? point
    if (code === undefined) return controlEscapes.get(other) ?? other
    return String.fromCodePoint(Number.parseInt(code, 16))
  })
}

/** The key in `object.key` or `object[key]`, or undefined when only a run can tell it. */
function keyName(member: AnyJsAstNode | undefined): string | undefined {
  const key = unwrap(member)
  if (key?.kind === "JS_NUMBER_LITERAL_EXPRESSION") return String(numericValue(key))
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

/** The call of `node`, directly or through wrappers as in `(rows.pop)()`. */
function callOf(node: AnyJsAstNode): JsCallExpression | undefined {
  const { parent } = node
  if (isWrapper(parent)) return callOf(parent)
  return parent?.kind === "JS_CALL_EXPRESSION" ? parent : undefined
}

/** The call that takes `node` as its first argument. */
function callOn(node: AnyJsAstNode): JsCallExpression | undefined {
  const call = node.parent?.parent?.parent
  if (call?.kind !== "JS_CALL_EXPRESSION") return undefined
  return call.arguments?.args[0]?.text === node.text ? call : undefined
}

/** The method that a call borrows for its first argument, as in `list.splice.call(rows, 0)`. */
function borrowedMethod(call: JsCallExpression): string | undefined {
  const borrow = unwrap(call.callee)
  if (!isMember(borrow) || !borrowingMethods.has(keyName(borrow.member) ?? "")) return undefined
  const method = unwrap(borrow.object)
  return isMember(method) ? keyName(method.member) : undefined
}

/** The global function that writes keys of its first argument, such as `Object.assign`. */
function writerName(call: JsCallExpression, model: SemanticModel): string | undefined {
  const callee = readCollection(call.callee)
  if (callee === undefined || model.binding(callee.root) !== undefined) return undefined
  const name = [callee.root.text, ...callee.names].join(".")
  return keyWriters.has(name) || objectWriters.has(name) ? name : undefined
}

/** Reads a key as `keyName` does, also one that a `const` holds. */
function constantKey(member: AnyJsAstNode | undefined, model: SemanticModel): string | undefined {
  return keyName(constantValue(member, model))
}

/** True when the use of an object at `node` writes one of its keys. */
function writesKey(node: AnyJsAstNode, model: SemanticModel): boolean {
  const { parent } = node
  if (parent?.kind === "JS_IDENTIFIER_EXPRESSION" || isWrapper(parent)) {
    return writesKey(parent, model)
  }
  if (parent?.kind === "JS_STATIC_MEMBER_ASSIGNMENT") return true
  if (parent?.kind === "JS_COMPUTED_MEMBER_ASSIGNMENT") return true
  const call = callOn(node)
  return call !== undefined && writerName(call, model) !== undefined
}

/** The name that `expression` is, with every use of it. */
function readName(expression: AnyJsAstNode | undefined, model: SemanticModel) {
  const node = unwrap(expression)
  if (node?.kind !== "JS_IDENTIFIER_EXPRESSION" || node.name === undefined) return undefined
  const uses = model.binding(node.name)?.allReferences() ?? []
  return { text: node.name.text, uses: uses.map((use) => use.syntax()) }
}

/** The number of items in a list, or Infinity when only a run can tell it. */
function itemCount(
  expression: AnyJsAstNode | undefined,
  model: SemanticModel,
  seen: readonly string[],
): number {
  const list = constantValue(expression, model)
  const name = readName(expression, model)
  const isChanged = name?.uses.some((use) => writesKey(use, model) || resizes(use, [], model))
  if (list?.kind !== "JS_ARRAY_EXPRESSION" || isChanged || seen.includes(name?.text ?? "")) {
    return Number.POSITIVE_INFINITY
  }
  const names = name === undefined ? seen : [...seen, name.text]
  return list.elements
    .map((item) => (item.kind === "JS_SPREAD" ? itemCount(item.argument, model, names) : 1))
    .reduce((total, count) => total + count, 0)
}

/** True when `expression` holds `key` for a copy, or when only a run can tell. */
function canHold(
  expression: AnyJsAstNode | undefined,
  key: string,
  model: SemanticModel,
  seen: readonly string[] = [],
): boolean {
  const source = constantValue(expression, model)
  const isList = source?.kind === "JS_ARRAY_EXPRESSION"
  // Copying the keys of a list leaves out its `length`.
  if (isList && key === "length") return false
  const name = readName(expression, model)
  if (seen.includes(name?.text ?? "")) return true
  if (name?.uses.some((use) => writesKey(use, model))) return true
  if (isList) return indexKey.test(key) && Number(key) < itemCount(expression, model, seen)
  if (source?.kind !== "JS_OBJECT_EXPRESSION") return true
  const names = name === undefined ? seen : [...seen, name.text]
  return source.members.some((member) =>
    member.kind === "JS_SPREAD"
      ? canHold(member.argument, key, model, names)
      : (objectKey(member, model) ?? key) === key,
  )
}

function objectKey(member: AnyJsObjectMember, model: SemanticModel): string | undefined {
  if (member.kind === "JS_SHORTHAND_PROPERTY_OBJECT_MEMBER") return member.name?.text
  if (!("name" in member)) return undefined
  const { name } = member
  if (name?.kind === "JS_COMPUTED_MEMBER_NAME") return constantKey(name.expression, model)
  if (name?.kind !== "JS_LITERAL_MEMBER_NAME") return undefined
  // A number names the key of its value: `0x1`, `1.0` and `1n` are all `"1"`.
  if (/^[\d.]/.test(name.text)) return String(Number(name.text.replace(/_|n$/g, "")))
  return decodeKey(name.text.replace(/^(["'])(.*)\1$/s, "$2"))
}

/** True when a call such as `Object.assign(node, { key })` can write `key` on its first argument. */
function canWrite(call: JsCallExpression, key: string, model: SemanticModel): boolean {
  const writer = writerName(call, model)
  if (writer === undefined) return false
  const [, ...others] = call.arguments?.args ?? []
  if (keyWriters.has(writer)) return (constantKey(others[0], model) ?? key) === key
  return others.some((other) => canHold(other, key, model))
}

/** True when a call returns its first argument, as `Object.assign` and a borrowed `sort` do. */
function returnsArgument(call: JsCallExpression, model: SemanticModel): boolean {
  if (reorderingMethods.has(borrowedMethod(call) ?? "")) return true
  return writerName(call, model)?.startsWith("Object.") ?? false
}

/** True when the use of a collection's root at `node` can change the size of `root.<names>`. */
function resizes(node: AnyJsAstNode | undefined, names: string[], model: SemanticModel): boolean {
  if (node?.kind === "JS_IDENTIFIER_ASSIGNMENT") return true
  const parent = node?.parent
  if (node === undefined || parent === undefined) return false
  if (parent.kind === "JS_IDENTIFIER_EXPRESSION" || isWrapper(parent)) {
    return resizes(parent, names, model)
  }
  const [next, ...rest] = names
  const written = next ?? "length"
  const isIndex = next !== undefined && indexKey.test(next)
  // A changed list can hold another item at the same index, even when it keeps its size.
  const isChangedBy = (method = "") =>
    (next === undefined && resizingMethods.has(method)) ||
    (isIndex && (resizingMethods.has(method) || reorderingMethods.has(method)))
  if (parent.kind === "JS_CALL_ARGUMENT_LIST") {
    const call = callOn(node)
    if (call === undefined) return false
    if (canWrite(call, written, model)) return true
    if (isChangedBy(borrowedMethod(call))) return true
    return returnsArgument(call, model) && resizes(call, names, model)
  }
  if (parent.kind === "JS_COMPUTED_MEMBER_ASSIGNMENT") {
    return (constantKey(parent.member, model) ?? written) === written
  }
  if (parent.kind === "JS_STATIC_MEMBER_ASSIGNMENT") return keyName(parent.member) === written
  if (!isMember(parent)) return false
  const name = constantKey(parent.member, model)
  // A key that only a run can tell may be the next one.
  const canBeNext =
    name === next || (name === undefined && parent.kind === "JS_COMPUTED_MEMBER_EXPRESSION")
  if (next !== undefined && canBeNext) return resizes(parent, rest, model)
  const call = callOf(parent)
  if (call === undefined) return false
  return isChangedBy(name) || (reorderingMethods.has(name ?? "") && resizes(call, names, model))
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
      (use) =>
        use.text === root.text && scopeDepth(use, model) === depth && resizes(use, names, model),
    )
}

function constantInitializer(declarator: AnyJsAstNode | undefined): AnyJsAstNode | undefined {
  if (declarator?.kind !== "JS_VARIABLE_DECLARATOR") return undefined
  const declaration = declarator.parent?.parent
  if (declaration?.kind !== "JS_VARIABLE_DECLARATION" || declaration.kindToken !== "const") {
    return undefined
  }
  return unwrap(declarator.initializer?.expression)
}

function constantValue(
  expression: AnyJsAstNode | undefined,
  model: SemanticModel,
): AnyJsAstNode | undefined {
  const node = unwrap(expression)
  if (node?.kind !== "JS_IDENTIFIER_EXPRESSION" || node.name === undefined) return node
  return constantInitializer(model.binding(node.name)?.syntax().parent)
}

/** True when the list in the `const` called `name` can have another size at this place. */
function isResized(name: AnyJsIdentifierReference, { model, earlier }: Place): boolean {
  const binding = model.binding(name)
  const statement = binding?.syntax().parent?.parent?.parent?.parent
  // Nodes have no identity. No other statement list around this place has the same text.
  if (statement?.parent?.text === earlier[0]?.parent?.text) {
    return earlier.some((other) => changesSize(other, { root: name, names: [] }, model))
  }
  return binding?.allReferences().some((use) => resizes(use.syntax(), [], model)) ?? false
}

/** The items, without spreads, of an array literal or of an unchanged `const` that holds one. */
function listedItems(expression: AnyJsAstNode | undefined, place: Place): AnyJsAstNode[] {
  const list = constantValue(expression, place.model)
  if (list?.kind !== "JS_ARRAY_EXPRESSION") return []
  const holder = unwrap(expression)
  if (holder?.kind === "JS_IDENTIFIER_EXPRESSION" && holder.name !== undefined) {
    if (isResized(holder.name, place)) return []
  }
  return list.elements.filter((item) => item.kind !== "JS_SPREAD")
}

/** Reads the `const` called `name` as if `source` were empty. */
function readEmptyName(
  name: AnyJsIdentifierReference,
  source: Collection,
  model: SemanticModel,
  seen: readonly string[],
): EmptyRead {
  if (name.text === "undefined") return "missing"
  if (seen.includes(name.text)) return "other"
  const declared = model.binding(name)?.syntax().parent
  const names = [...seen, name.text]
  if (declared?.kind !== "JS_ARRAY_BINDING_PATTERN_ELEMENT") {
    return readEmpty(constantInitializer(declared), source, model, names)
  }
  const list = constantInitializer(declared.parent?.parent?.parent)
  const isMissing = declared.init === undefined && readEmpty(list, source, model, names) === "list"
  return isMissing ? "missing" : "other"
}

/** Reads `expression` as if `source` were empty. */
function readEmpty(
  expression: AnyJsAstNode | undefined,
  source: Collection,
  model: SemanticModel,
  seen: readonly string[] = [],
): EmptyRead {
  const node = unwrap(expression)
  const path = readCollection(node)
  if (path !== undefined && collectionKey(path) === collectionKey(source)) {
    if (scopeDepth(path.root, model) === scopeDepth(source.root, model)) return "list"
  }
  if (node?.kind === "JS_ARRAY_HOLE") return "missing"
  if (node?.kind === "JS_UNARY_EXPRESSION" && node.operatorToken === "void") return "missing"
  if (node?.kind === "JS_IDENTIFIER_EXPRESSION" && node.name !== undefined) {
    return readEmptyName(node.name, source, model, seen)
  }
  const isCall = node?.kind === "JS_CALL_EXPRESSION"
  const member = isCall ? unwrap(node.callee) : node
  if (!isMember(member)) return "other"
  const owner = readEmpty(member.object, source, model, seen)
  const name = keyName(member.member)
  if (owner === "list" && isCall) {
    if (lookupMethods.has(name ?? "")) return "missing"
    return listMethods.has(name ?? "") ? "list" : "other"
  }
  if (owner === "list") return indexKey.test(name ?? "0") ? "missing" : "other"
  const isOptional =
    member.kind === "JS_STATIC_MEMBER_EXPRESSION"
      ? member.operatorToken === "?."
      : member.optionalChainToken !== undefined
  // Without `?.`, a read from a missing item throws, so the check cannot pass.
  return owner === "skipped" || (owner === "missing" && isOptional) ? "skipped" : "other"
}

/** True for an item that `toEqual` reads as no item when `source` is empty, as `[undefined]`. */
function canBeMissing(item: AnyJsAstNode, source: Collection, model: SemanticModel): boolean {
  return ["missing", "skipped"].includes(readEmpty(item, source, model))
}

function isEmptyArray(expression: AnyJsAstNode | undefined): boolean {
  const list = unwrap(expression)
  return list?.kind === "JS_ARRAY_EXPRESSION" && list.elements.length === 0
}

function numberValue(expression: AnyJsAstNode | undefined, model: SemanticModel): number {
  return numericValue(constantValue(expression, model))
}

function withoutMap(expression: AnyJsAstNode | undefined): AnyJsAstNode | undefined {
  const node = unwrap(expression)
  if (node?.kind !== "JS_CALL_EXPRESSION") return node
  const callee = unwrap(node.callee)
  return isMember(callee) && keyName(callee.member) === "map" ? callee.object : undefined
}

function provesItems(assertion: Assertion, source: Collection, place: Place): boolean {
  const { model } = place
  const { matcher, modifiers } = assertion
  const [expected] = assertion.expected
  if (modifiers.length > 0) {
    return modifiers.join() === "not" && matcher === "toEqual" && isEmptyArray(expected)
  }
  if (matcher === "toHaveLength") return numberValue(expected, model) > 0
  if (membershipMatchers.has(matcher)) return expected !== undefined
  const items = listedItems(expected, place)
  if (matcher === "toStrictEqual") return items.length > 0
  return matcher === "toEqual" && items.some((item) => !canBeMissing(item, source, model))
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
function provenCollection(statement: AnyJsAstNode, place: Place): Collection | undefined {
  if (statement.kind !== "JS_EXPRESSION_STATEMENT") return undefined
  const checked = unwrap(statement.expression)
  const assertion = readAssertion(
    checked?.kind === "JS_AWAIT_EXPRESSION" ? checked.argument : checked,
  )
  if (assertion === undefined) return undefined
  const actual = unwrap(assertion.actual)
  if (
    isMember(actual) &&
    lengthNames.has(keyName(actual.member) ?? "") &&
    provesLength(assertion, place.model)
  ) {
    return readCollection(withoutMap(actual.object))
  }
  const collection = readCollection(withoutMap(actual))
  if (collection === undefined) return undefined
  return provesItems(assertion, collection, place) ? collection : undefined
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
  for (const [index, statement] of statements.entries()) {
    // A function declared below can be called above.
    const earlier = statements.filter(
      (other, position) => position < index || other.kind === "JS_FUNCTION_DECLARATION",
    )
    if (statement.kind === "JS_FOR_OF_STATEMENT" && statement.awaitToken === undefined) {
      const collection = readCollection(statement.expression)
      const unguarded = collection !== undefined && !proven.has(collectionKey(collection))
      if (
        unguarded &&
        listedItems(statement.expression, { model, earlier }).length === 0 &&
        checksItems(statement, model)
      ) {
        registerDiagnostic(statement, "information", message)
      }
    }
    for (const [key, collection] of proven) {
      if (changesSize(statement, collection, model)) proven.delete(key)
    }
    const collection = provenCollection(statement, { model, earlier })
    if (collection !== undefined && !changesSize(statement, collection, model)) {
      proven.set(collectionKey(collection), collection)
    }
  }
}

function isTestFunction(expression: AnyJsExpression | undefined): boolean {
  const callee = unwrap(expression)
  if (callee?.kind === "JS_IDENTIFIER_EXPRESSION") return testNames.has(callee.name?.text ?? "")
  const isTable = callee?.kind === "JS_TEMPLATE_EXPRESSION"
  if (!isTable && callee?.kind !== "JS_CALL_EXPRESSION") return false
  const each = memberCall(isTable ? callee.tag : callee.callee, { loose: true })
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
