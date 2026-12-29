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
import {
  anyValue,
  canHaveItem,
  changeAnywhere,
  changeRange,
  copyItems,
  countFilled,
  fillItems,
  hole,
  type Item,
  type ItemChange,
  type Items,
  isLikeEmpty,
  joinItems,
  lengthOf,
  logicalChange,
  loseItems,
  moveItems,
  oneItem,
  reverseItems,
  settleItems,
  someValue,
  sortItems,
  spreadItems,
  unknownItems,
} from "./list-items.ts"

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
/** After these, a `Reflect` call can leave a key as it is, without an error. */
const lockingCalls = new Set([
  "Object.defineProperties",
  "Object.defineProperty",
  "Object.freeze",
  "Object.preventExtensions",
  "Object.seal",
  "Reflect.defineProperty",
  "Reflect.preventExtensions",
])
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
const indexKey = /^(?:0|[1-9]\d*)$/
/** A key from here on is no index of a list, so a write to it leaves the length alone. */
const indexLimit = 2 ** 32 - 1
const updateKinds = new Set(["JS_PRE_UPDATE_EXPRESSION", "JS_POST_UPDATE_EXPRESSION"])
const groupedTargets = new Set([
  "JS_PARENTHESIZED_ASSIGNMENT",
  "TS_AS_ASSIGNMENT",
  "TS_NON_NULL_ASSERTION_ASSIGNMENT",
  "TS_SATISFIES_ASSIGNMENT",
  "TS_TYPE_ASSERTION_ASSIGNMENT",
])
/** The nodes between a change and the statement that always makes it. */
const changeKinds = new Set([
  ...groupedTargets,
  ...updateKinds,
  "JS_COMPUTED_MEMBER_ASSIGNMENT",
  "JS_ASSIGNMENT_EXPRESSION",
  "JS_UNARY_EXPRESSION",
])
const truthyKinds = new Set([
  "JS_ARRAY_EXPRESSION",
  "JS_ARROW_FUNCTION_EXPRESSION",
  "JS_CLASS_EXPRESSION",
  "JS_FUNCTION_EXPRESSION",
  "JS_NEW_EXPRESSION",
  "JS_OBJECT_EXPRESSION",
  "JS_REGEX_LITERAL_EXPRESSION",
])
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
const statementLists = new Set(["JS_STATEMENT_LIST", "JS_MODULE_ITEM_LIST"])
const loopKinds = new Set([
  "JS_FOR_STATEMENT",
  "JS_FOR_IN_STATEMENT",
  "JS_FOR_OF_STATEMENT",
  "JS_WHILE_STATEMENT",
  "JS_DO_WHILE_STATEMENT",
])

type Collection = { root: AnyJsIdentifierReference; names: string[] }
type Assertion = NonNullable<ReturnType<typeof readAssertion>>
/** A point in a run of one function or of the module, where an expression is read. */
type Place = {
  model: SemanticModel
  /** The scope depth of that function. Other functions can change a name from outside it. */
  depth: number
  /** The nodes of the same run that can run before this point. */
  earlier: readonly AnyJsAstNode[]
  /** The names whose values are being read, so that `const list = [...list]` ends. */
  seen: readonly string[]
  /** The collection to read as empty when an item is judged. */
  source?: Collection
}
/** The uses of a name in one earlier node, or without `node` all its uses in any order. */
type Step = { node?: AnyJsAstNode; uses: AnyJsAstNode[]; place: Place }
/** An argument of a call at `index`, or further on when a spread stands before it. */
type Argument = { call: JsCallExpression; args: readonly AnyJsAstNode[]; index: number }
/** A call that writes keys of an object. */
type KeyWrite = {
  call: JsCallExpression
  writer: string
  /** The arguments from the first key or source on. */
  others: readonly AnyJsAstNode[]
  /** The objects that can make the write fail when one of their keys is locked. */
  objects: readonly AnyJsAstNode[]
  /** False when the call can write to another object instead. */
  isOnObject: boolean
}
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

/** The spread of `node`, directly or through wrappers as in `...(list as const)`. */
function spreadOf({ parent }: AnyJsAstNode): AnyJsAstNode | undefined {
  if (isWrapper(parent)) return spreadOf(parent)
  return parent?.kind === "JS_SPREAD" ? parent : undefined
}

/** The call that takes `node` as an argument, also from a list as in `call(...[node])`. */
function argumentCall({ parent }: AnyJsAstNode): JsCallExpression | undefined {
  const owner = parent?.parent
  if (parent?.kind === "JS_ARRAY_ELEMENT_LIST") {
    const spread = owner && spreadOf(owner)
    return spread && argumentCall(spread)
  }
  const call = parent?.kind === "JS_CALL_ARGUMENT_LIST" ? owner?.parent : undefined
  return call?.kind === "JS_CALL_EXPRESSION" ? call : undefined
}

function isSpread({ kind }: AnyJsAstNode): boolean {
  return kind === "JS_SPREAD"
}

/** `nodes` with the items of each spread list in its place, when the source tells them. */
function expandSpreads(
  nodes: readonly AnyJsAstNode[],
  model: SemanticModel,
  seen: readonly string[] = [],
): AnyJsAstNode[] {
  return nodes.flatMap((node) => {
    const list = node.kind === "JS_SPREAD" ? unwrap(node.argument) : undefined
    const value = constantValue(list, model)
    if (value?.kind !== "JS_ARRAY_EXPRESSION") return [node]
    if (list?.kind !== "JS_IDENTIFIER_EXPRESSION" || list.name === undefined) {
      return expandSpreads(value.elements, model, seen)
    }
    const { name } = list
    const uses = model.binding(name)?.allReferences() ?? []
    // A list that is only ever spread cannot have changed.
    const isFixed = uses.every((use) => {
      const { parent } = use.syntax()
      return parent !== undefined && spreadOf(parent) !== undefined
    })
    if (!isFixed || seen.includes(name.text)) return [node]
    return expandSpreads(value.elements, model, [...seen, name.text])
  })
}

function readArguments(call: JsCallExpression, model: SemanticModel): AnyJsAstNode[] {
  return expandSpreads(call.arguments?.args ?? [], model)
}

/** The argument at `index`, or the spread before it that hides which one that is. */
function argumentAt(args: readonly AnyJsAstNode[], index: number): AnyJsAstNode | undefined {
  return args.slice(0, index + 1).find(isSpread) ?? args[index]
}

/** The arguments that `node` can be. Nodes have no identity, so equal ones count together. */
function argumentsOf(node: AnyJsAstNode, model: SemanticModel): Argument[] {
  const call = argumentCall(node)
  if (call === undefined) return []
  const args = readArguments(call, model)
  return args.flatMap(({ text }, index) => (text === node.text ? [{ call, args, index }] : []))
}

/** `node` as an argument that can be the first one, when each spread before it is empty. */
function firstArgument(node: AnyJsAstNode, model: SemanticModel): Argument | undefined {
  return argumentsOf(node, model).find(({ args, index }) => args.slice(0, index).every(isSpread))
}

/** The call that surely takes `node` as its first argument. */
function callOn(node: AnyJsAstNode, model: SemanticModel): JsCallExpression | undefined {
  return argumentsOf(node, model).find(({ index }) => index === 0)?.call
}

/** The method that a call borrows for its first argument, as in `list.splice.call(rows, 0)`. */
function borrowedMethod(call: JsCallExpression): string | undefined {
  const borrow = unwrap(call.callee)
  if (!isMember(borrow) || !borrowingMethods.has(keyName(borrow.member) ?? "")) return undefined
  const method = unwrap(borrow.object)
  return isMember(method) ? keyName(method.member) : undefined
}

/** The name of the global function that a call runs, such as `Object.assign`. */
function globalName(call: JsCallExpression, model: SemanticModel): string | undefined {
  const callee = readCollection(call.callee)
  if (callee === undefined || model.binding(callee.root) !== undefined) return undefined
  return [callee.root.text, ...callee.names].join(".")
}

/** The global function that writes keys of its first argument, such as `Object.assign`. */
function writerName(call: JsCallExpression, model: SemanticModel): string | undefined {
  const name = globalName(call, model) ?? ""
  return keyWriters.has(name) || objectWriters.has(name) ? name : undefined
}

/** The path that `expression` reads, with each `const` replaced by the path that it holds. */
function originOf(
  expression: AnyJsAstNode | undefined,
  model: SemanticModel,
  seen: readonly string[] = [],
): Collection | undefined {
  const path = readCollection(expression)
  if (path === undefined || seen.includes(path.root.text)) return path
  const initializer = constantInitializer(model.binding(path.root)?.syntax().parent)
  const held = originOf(initializer, model, [...seen, path.root.text])
  return held === undefined ? path : { root: held.root, names: [...held.names, ...path.names] }
}

/** True when `receiver` can be the same object as `target`, under another name or by a choice. */
function canBeTarget(receiver: AnyJsAstNode, target: AnyJsAstNode, model: SemanticModel): boolean {
  if (isSpread(receiver)) return true
  const origin = originOf(target, model)
  const path = originOf(receiver, model)
  if (path !== undefined && origin !== undefined && collectionKey(path) === collectionKey(origin)) {
    return true
  }
  const value = constantValue(receiver, model)
  if (value === undefined || truthyKinds.has(value.kind)) return false
  const uses = [...target.descendants(nameUses)].map((use) => use.text)
  const roots = new Set([...uses, origin?.root.text])
  // Two different paths are two lists, as everywhere in this rule.
  if (path !== undefined && readCollection(value) !== undefined) {
    return origin === undefined && roots.has(path.root.text)
  }
  return value.descendants(nameUses).some((use) => roots.has(use.text))
}

/** True when the call on `object` can lock `key`, or each key when `key` is unknown. */
function locksKey(object: AnyJsAstNode, key: string | undefined, place: Place): boolean {
  const { model } = place
  const call = firstArgument(object, model)?.call
  if (call === undefined || !lockingCalls.has(globalName(call, model) ?? "")) return false
  const write = writeOn(object, model)
  if (write === undefined || key === undefined) return true
  // A list with a locked length takes no new items.
  return [key, "length"].some((name) => canWrite(write, name, place))
}

/** True when a call before `place`, other than `own`, can have locked `key` of `object`. */
function isLocked(
  object: AnyJsAstNode,
  key: string | undefined,
  own: JsCallExpression,
  place: Place,
): boolean {
  const { model } = place
  return [...object.descendants(nameUses)].some(
    (name) =>
      name.kind === "JS_REFERENCE_IDENTIFIER" &&
      earlierSteps(name, place).some((step) =>
        step.uses.some((use) =>
          sameObject(use, model).some(
            (other) => argumentCall(other)?.text !== own.text && locksKey(other, key, step.place),
          ),
        ),
      ),
  )
}

/** True when `target` is a fixed list or object, without a setter that takes the value. */
function passesValues(target: AnyJsAstNode | undefined, model: SemanticModel): boolean {
  const value = constantValue(target, model)
  if (value?.kind === "JS_ARRAY_EXPRESSION") return true
  if (value?.kind !== "JS_OBJECT_EXPRESSION") return false
  return value.members.every(
    ({ kind }) => kind !== "JS_GETTER_OBJECT_MEMBER" && kind !== "JS_SETTER_OBJECT_MEMBER",
  )
}

/** The write that a call makes on `node`. `Reflect.set` writes on its fourth argument, if any. */
function writeOn(node: AnyJsAstNode, model: SemanticModel): KeyWrite | undefined {
  const places = argumentsOf(node, model)
  const [{ call, args } = {}] = places
  const writer = call && writerName(call, model)
  if (call === undefined || args === undefined || writer === undefined) return undefined
  const isSet = writer === "Reflect.set"
  const first = isSet ? places.find(({ index }) => index === 0) : firstArgument(node, model)
  if (first !== undefined) {
    const others = args.slice(first.index + 1)
    const receiver = isSet ? argumentAt(others, 2) : undefined
    const isSame = receiver === undefined || unwrap(receiver)?.text === unwrap(node)?.text
    if (isSame || canBeTarget(receiver, node, model)) {
      return { call, writer, others, objects: [node], isOnObject: isSame && first.index === 0 }
    }
  }
  const target = argumentAt(args, 0)
  const canReceive = places.some(({ index }) => {
    const spreads = args.slice(0, index).filter(isSpread).length
    return spreads === 0 ? index === 3 : index - spreads <= 3
  })
  if (!isSet || target === undefined || !canReceive) return undefined
  // Behind a spread of the target, no key is known.
  const others = isSpread(target) ? args : args.slice(1)
  const isOnObject = !args.slice(0, 3).some(isSpread) && passesValues(target, model)
  return { call, writer, others, objects: [target, node], isOnObject }
}

/** True when `write` surely runs on its object. A `Reflect` call can fail without an error. */
function isSureWrite({ call, writer, others, objects, isOnObject }: KeyWrite, place: Place) {
  if (!isOnObject || !writer.startsWith("Reflect.")) return isOnObject
  const key = constantKey(argumentAt(others, 0), place.model)
  return !objects.some((object) => isLocked(object, key, call, place))
}

/** Reads a key as `keyName` does, also one that a `const` holds. */
function constantKey(member: AnyJsAstNode | undefined, model: SemanticModel): string | undefined {
  return keyName(constantValue(member, model))
}

/** The expressions that stand for the object used at `node`, as `list` and `list.sort()` do. */
function sameObject(node: AnyJsAstNode, model: SemanticModel): AnyJsAstNode[] {
  const { parent } = node
  if (parent?.kind === "JS_IDENTIFIER_EXPRESSION" || isWrapper(parent)) {
    return sameObject(parent, model)
  }
  const call = isMember(parent) ? callOf(parent) : callOn(node, model)
  if (call === undefined) return [node]
  const returnsIt = isMember(parent)
    ? reorderingMethods.has(constantKey(parent.member, model) ?? "")
    : returnsArgument(call, model)
  return returnsIt ? [node, ...sameObject(call, model)] : [node]
}

/** True when the use of an object at `node` can write one of its keys that `matters`. */
function writesKey(
  node: AnyJsAstNode,
  model: SemanticModel,
  matters: (key: string) => boolean,
): boolean {
  return sameObject(node, model).some((object) => {
    const { parent } = object
    if (
      parent?.kind === "JS_STATIC_MEMBER_ASSIGNMENT" ||
      parent?.kind === "JS_COMPUTED_MEMBER_ASSIGNMENT"
    ) {
      const key = constantKey(parent.member, model)
      return key === undefined || matters(key)
    }
    return writeOn(object, model) !== undefined
  })
}

/** The nodes of one list that can run before the one at `index`. */
function earlierNodes(nodes: readonly AnyJsAstNode[], index: number): AnyJsAstNode[] {
  // A function declared below can be called above.
  return nodes.filter(
    (other, position) => position < index || other.kind === "JS_FUNCTION_DECLARATION",
  )
}

/** The uses of `name` that can run before `place`. */
function earlierSteps(name: AnyJsIdentifierReference, place: Place): Step[] {
  const { model } = place
  const depth = scopeDepth(name, model)
  const seen = [...place.seen, name.text]
  if (depth === undefined || depth < place.depth) {
    const uses = model.binding(name)?.allReferences() ?? []
    return [{ uses: uses.map((use) => use.syntax()), place: { ...place, seen } }]
  }
  return place.earlier.flatMap((node, index) => {
    const uses = [...node.descendants(nameUses)].filter(
      (use) => use.text === name.text && scopeDepth(use, model) === depth,
    )
    if (uses.length === 0) return []
    return [
      { node, uses, place: { ...place, seen, earlier: earlierNodes(place.earlier, index + 1) } },
    ]
  })
}

/** The place where the variable called `name` gets its first value. */
function declarationPlace(name: AnyJsIdentifierReference, place: Place): Place {
  const binding = place.model.binding(name)
  const path = binding?.syntax().ancestors() ?? []
  const end = path.findIndex((node) => statementLists.has(node.kind))
  const earlier = path.slice(1, end + 1).flatMap((list, level) => {
    const nodes = list.children()
    // Nodes have no identity, but one list cannot declare the same `const` twice.
    return earlierNodes(
      nodes,
      nodes.findLastIndex((node) => node.text === path[level]?.text),
    )
  })
  const depth = binding?.scope().ancestors().length ?? 0
  return { ...place, depth, earlier, seen: [...place.seen, name.text] }
}

/** The value of `expression`, also one that a `const` holds, with the earlier uses of that `const`. */
function readValue(expression: AnyJsAstNode | undefined, place: Place) {
  const value = unwrap(expression)
  if (value?.kind !== "JS_IDENTIFIER_EXPRESSION" || value.name === undefined) {
    return { value, steps: [], place }
  }
  return {
    value: place.seen.includes(value.name.text) ? undefined : constantValue(value, place.model),
    steps: earlierSteps(value.name, place),
    place: declarationPlace(value.name, place),
  }
}

/** The values that `expression` can have; one that only a run can tell counts as no missing item. */
function readItem(expression: AnyJsAstNode | undefined, place: Place): Item {
  const { model, source } = place
  if (expression === undefined) return ["undefined"]
  if (expression.kind === "JS_SPREAD") return anyValue
  const node = unwrap(expression)
  if (node?.kind === "JS_ASSIGNMENT_EXPRESSION") {
    const operator = node.operatorToken ?? "="
    if (operator === "=") return readItem(node.right, place)
    // A skipped write gives the old value, which only a run can tell.
    return logicalChange(operator, readItem(node.right, place))?.(anyValue) ?? someValue
  }
  if (["missing", "skipped"].includes(readEmpty(node, source, model))) return ["undefined"]
  const value = constantValue(node, model)
  if (value?.kind === "JS_NULL_LITERAL_EXPRESSION") return ["null"]
  if (truthyKinds.has(value?.kind ?? "")) return ["truthy"]
  const text = staticText(value)
  const number = numericValue(value)
  const isKnown = text !== undefined || !Number.isNaN(number)
  if (!isKnown && value?.kind !== "JS_BOOLEAN_LITERAL_EXPRESSION") return someValue
  return text || number || value?.text === "true" ? ["truthy"] : ["falsy"]
}

function changeKey(items: Items, key: string | undefined, change: ItemChange): Items {
  if (key === undefined) return changeAnywhere(items, change)
  const index = Number(key)
  if (!indexKey.test(key) || index >= indexLimit) return items
  return changeRange(items, index, index + 1, change)
}

/** The items after the keys of `source` are copied to their list. */
function copyKeys(items: Items, source: AnyJsAstNode, place: Place): Items {
  const { value, steps, place: origin } = readValue(source, place)
  if (value?.kind === "JS_ARRAY_EXPRESSION") return copyItems(items, readItems(source, place))
  const isWritten = steps.some(({ uses }) =>
    uses.some((use) => writesKey(use, place.model, (key) => indexKey.test(key))),
  )
  if (value?.kind !== "JS_OBJECT_EXPRESSION" || isWritten) {
    return loseItems(items, (index) => canHold(source, String(index), place))
  }
  return value.members.reduce((now, member) => {
    if (member.kind === "JS_SPREAD") {
      return member.argument === undefined ? now : copyKeys(now, member.argument, origin)
    }
    const isValue = member.kind === "JS_PROPERTY_OBJECT_MEMBER"
    const item = isValue ? readItem(member.value, origin) : anyValue
    return changeKey(now, objectKey(member, place.model), () => item)
  }, items)
}

/** The items after `method`, one of `reorderingMethods`, runs on their list. */
function reorderItems(
  items: Items,
  method: string | undefined,
  args: readonly AnyJsAstNode[],
  place: Place,
): Items {
  if (method === "sort") return sortItems(items)
  if (method === "reverse") return reverseItems(items)
  const position = (index: number, otherwise: number) =>
    index < args.length ? numberValue(args[index], place.model) : otherwise
  const end = position(2, Number.POSITIVE_INFINITY)
  if (method === "copyWithin") return moveItems(items, position(0, 0), position(1, 0), end)
  // The items of a spread can be any of the arguments.
  const start = args[0]?.kind === "JS_SPREAD" ? Number.NaN : position(1, 0)
  return fillItems(items, readItem(args[0], place), start, end)
}

/** The arguments of the borrowed method in `list.fill.call(rows, 0)` or `list.fill.apply(rows, [0])`. */
function borrowedArguments(call: JsCallExpression, model: SemanticModel): readonly AnyJsAstNode[] {
  const borrow = unwrap(call.callee)
  const [, ...others] = readArguments(call, model)
  if (!isMember(borrow) || keyName(borrow.member) !== "apply") return others
  const list = unwrap(others[0])
  return list?.kind === "JS_ARRAY_EXPRESSION" ? expandSpreads(list.elements, model) : []
}

/** The item that `Object.defineProperty` writes for this descriptor, such as `{ value: 1 }`. */
function definedItem(descriptor: AnyJsAstNode | undefined, place: Place): Item {
  const node = unwrap(descriptor)
  const members = node?.kind === "JS_OBJECT_EXPRESSION" ? [...node.members] : []
  const isKnown = members.every((member) => objectKey(member, place.model) !== undefined)
  const last = members.findLast((member) => objectKey(member, place.model) === "value")
  const isValue = isKnown && last?.kind === "JS_PROPERTY_OBJECT_MEMBER"
  return [...(isValue ? readItem(last.value, place) : anyValue), "hidden"]
}

/** The change that the write to `target` makes. */
function writtenChange(target: AnyJsAstNode, place: Place): ItemChange {
  const { parent } = target
  if (parent !== undefined && groupedTargets.has(parent.kind)) return writtenChange(parent, place)
  // Arithmetic gives a number or a text, never a missing item.
  if (updateKinds.has(parent?.kind ?? "")) return () => ["falsy", "truthy"]
  if (parent?.kind !== "JS_ASSIGNMENT_EXPRESSION") return () => anyValue
  const item = readItem(parent.right, place)
  const operator = parent.operatorToken ?? "="
  if (operator === "=") return () => item
  return logicalChange(operator, item) ?? (() => ["falsy", "truthy"])
}

/** The items after the use of their list as `object`. */
function changeItems(items: Items, object: AnyJsAstNode, place: Place): Items {
  const { model } = place
  const { parent } = object
  if (parent?.kind === "JS_COMPUTED_MEMBER_ASSIGNMENT") {
    return changeKey(items, constantKey(parent.member, model), writtenChange(parent, place))
  }
  if (isMember(parent)) {
    const key = constantKey(parent.member, model)
    if (isDeleted(parent)) return changeKey(items, key, () => hole)
    const call = reorderingMethods.has(key ?? "") ? callOf(parent) : undefined
    return call === undefined ? items : reorderItems(items, key, readArguments(call, model), place)
  }
  const call = callOn(object, model)
  const method = call && borrowedMethod(call)
  if (call !== undefined && reorderingMethods.has(method ?? "")) {
    return reorderItems(items, method, borrowedArguments(call, model), place)
  }
  if (call !== undefined && globalName(call, model) === "Reflect.deleteProperty") {
    const key = constantKey(argumentAt(readArguments(call, model), 1), model)
    const change = (now: Items) => changeKey(now, key, () => hole)
    return isLocked(object, key, call, place) ? settleItems(items, [change]) : change(items)
  }
  const write = writeOn(object, model)
  if (write === undefined) return items
  const change = (now: Items) => writeItems(now, write, place)
  return isSureWrite(write, place) ? change(items) : settleItems(items, [change])
}

/** The items after `write` ran on their list. */
function writeItems(items: Items, write: KeyWrite, place: Place): Items {
  const { writer, others } = write
  if (writer === "Object.assign") {
    return others.reduce((now, source) => copyKeys(now, source, place), items)
  }
  if (keyWriters.has(writer)) {
    const value = argumentAt(others, 1)
    const item = writer === "Reflect.set" ? readItem(value, place) : definedItem(value, place)
    return changeKey(items, constantKey(argumentAt(others, 0), place.model), () => item)
  }
  return loseItems(items, (index) => canWrite(write, String(index), place))
}

function isDeleted({ parent }: AnyJsAstNode): boolean {
  if (isWrapper(parent)) return isDeleted(parent)
  return parent?.kind === "JS_UNARY_EXPRESSION" && parent.operatorToken === "delete"
}

/** True when `change` always runs, after everything else that the statement `node` does. */
function isWholeStatement(change: AnyJsAstNode, node: AnyJsAstNode): boolean {
  const { parent } = change
  if (parent === undefined) return false
  if (parent.kind === "JS_EXPRESSION_STATEMENT") {
    // Only one ancestor of the change is as deep as `node`.
    return node.kind === parent.kind && node.ancestors().length === parent.ancestors().length
  }
  if (!isWrapper(parent) && !changeKinds.has(parent.kind)) return false
  // `&&=`, `||=` and `??=` can skip their right side. No target on the left has a kind of it.
  const canSkip =
    parent.kind === "JS_ASSIGNMENT_EXPRESSION" &&
    logicalChange(parent.operatorToken ?? "=", hole) !== undefined &&
    parent.right?.kind === change.kind
  return !canSkip && isWholeStatement(parent, node)
}

/** True when a function inside `node` holds `use`, so that only a run can tell when it runs. */
function isDeferred(use: AnyJsAstNode, node: AnyJsAstNode): boolean {
  const path = use.ancestors()
  const inside = path.slice(0, path.length - node.ancestors().length)
  return inside.some(({ kind }) => functionScopeKinds.has(kind))
}

/** True when the use of a list always makes its change, as the last one of the statement `node`. */
function isSureChange(use: AnyJsAstNode, node: AnyJsAstNode, model: SemanticModel): boolean {
  const object = sameObject(use, model).at(-1) ?? use
  const { parent } = object
  if (isMember(parent) && isDeleted(parent)) return isWholeStatement(parent, node)
  return isWholeStatement(argumentCall(object) ?? object, node)
}

function changeSteps(items: Items, steps: readonly Step[]): Items {
  const changeOf =
    (use: AnyJsAstNode, place: Place) =>
    (before: Items): Items =>
      sameObject(use, place.model).reduce((now, object) => changeItems(now, object, place), before)
  const deferred = steps.flatMap(({ node, uses, place }) =>
    uses
      .filter((use) => node === undefined || isDeferred(use, node))
      .map((use) => changeOf(use, place)),
  )
  let now = settleItems(items, deferred)
  for (const { node, uses, place } of steps) {
    if (node === undefined) continue
    const direct = uses.filter((use) => !isDeferred(use, node))
    const sure = direct.filter((use) => isSureChange(use, node, place.model))
    const others = direct.filter((use) => !sure.includes(use))
    now = settleItems(
      now,
      others.map((use) => changeOf(use, place)),
    )
    // In `list[0] = list[1] = 1` the last write runs first.
    now = sure.reduceRight((before, use) => changeOf(use, place)(before), now)
    now = settleItems(now, deferred)
  }
  return now
}

/** The items at `place` of an array literal or of a `const` that holds one. */
function readItems(expression: AnyJsAstNode | undefined, place: Place): Items {
  const { value, steps, place: origin } = readValue(expression, place)
  if (
    value?.kind !== "JS_ARRAY_EXPRESSION" ||
    steps.some(({ uses }) => uses.some((use) => resizes(use, [], place)))
  ) {
    return unknownItems
  }
  const parts = value.elements.map((item) => {
    if (item.kind === "JS_SPREAD") return spreadItems(readItems(item.argument, origin))
    return oneItem(item.kind === "JS_ARRAY_HOLE" ? hole : readItem(item, origin))
  })
  return changeSteps(joinItems(parts), steps)
}

/** True when `expression` holds `key` for a copy, or when only a run can tell. */
function canHold(expression: AnyJsAstNode | undefined, key: string, place: Place): boolean {
  const source = readValue(expression, place)
  const isList = source.value?.kind === "JS_ARRAY_EXPRESSION"
  // Copying the keys of a list leaves out its `length`.
  if (isList && key === "length") return false
  const isWritten = source.steps.some(({ uses }) =>
    uses.some((use) => writesKey(use, place.model, (name) => name === key)),
  )
  if (isWritten && !(isList && indexKey.test(key))) return true
  if (isList) return indexKey.test(key) && canHaveItem(readItems(expression, place), Number(key))
  if (source.value?.kind !== "JS_OBJECT_EXPRESSION") return true
  return source.value.members.some((member) =>
    member.kind === "JS_SPREAD"
      ? canHold(member.argument, key, source.place)
      : (objectKey(member, place.model) ?? key) === key,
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

/** True when a write such as `Object.assign(node, { key })` can write `key`. */
function canWrite({ writer, others }: KeyWrite, key: string, place: Place): boolean {
  if (keyWriters.has(writer)) {
    return (constantKey(argumentAt(others, 0), place.model) ?? key) === key
  }
  return others.some((other) => canHold(other, key, place))
}

/** True when `Reflect.deleteProperty(node, key)` can delete `key` from its first argument. */
function canDelete({ call, args, index }: Argument, key: string, model: SemanticModel): boolean {
  if (globalName(call, model) !== "Reflect.deleteProperty") return false
  return (constantKey(argumentAt(args.slice(index + 1), 0), model) ?? key) === key
}

/** True when a call returns its first argument, as `Object.assign` and a borrowed `sort` do. */
function returnsArgument(call: JsCallExpression, model: SemanticModel): boolean {
  if (reorderingMethods.has(borrowedMethod(call) ?? "")) return true
  const name = globalName(call, model) ?? ""
  return name === "Object.assign" || (name.startsWith("Object.") && lockingCalls.has(name))
}

/** True when a write to `target` never runs, because its value is there already. */
function isSkippedWrite({ parent }: AnyJsAstNode, isTruthy: boolean): boolean {
  if (parent !== undefined && groupedTargets.has(parent.kind)) {
    return isSkippedWrite(parent, isTruthy)
  }
  if (parent?.kind !== "JS_ASSIGNMENT_EXPRESSION") return false
  return parent.operatorToken === "??=" || (isTruthy && parent.operatorToken === "||=")
}

/** True when the use of a collection's root at `node` can change the size of `root.<names>`. */
function resizes(node: AnyJsAstNode | undefined, names: string[], place: Place): boolean {
  const { model } = place
  if (node?.kind === "JS_IDENTIFIER_ASSIGNMENT") return !isSkippedWrite(node, true)
  const parent = node?.parent
  if (node === undefined || parent === undefined) return false
  if (parent.kind === "JS_IDENTIFIER_EXPRESSION" || isWrapper(parent)) {
    return resizes(parent, names, place)
  }
  const [next, ...rest] = names
  const isIndex = next !== undefined && indexKey.test(next)
  // A shorter list loses the items at its last indexes.
  const written = next === undefined || isIndex ? ["length"] : []
  if (next !== undefined) written.push(next)
  // A changed list can hold another item at the same index, even when it keeps its size.
  const isChangedBy = (method = "") =>
    (next === undefined && resizingMethods.has(method)) ||
    (isIndex && (resizingMethods.has(method) || reorderingMethods.has(method)))
  if (argumentCall(node) !== undefined) {
    const write = writeOn(node, model)
    if (write !== undefined && written.some((key) => canWrite(write, key, place))) return true
    const first = firstArgument(node, model)
    if (first === undefined) return false
    // The length of a list cannot be deleted, but the list itself can.
    if (next !== undefined && canDelete(first, next, model)) return true
    if (isChangedBy(borrowedMethod(first.call))) return true
    return returnsArgument(first.call, model) && resizes(first.call, names, place)
  }
  if (
    parent.kind === "JS_STATIC_MEMBER_ASSIGNMENT" ||
    parent.kind === "JS_COMPUTED_MEMBER_ASSIGNMENT"
  ) {
    const key = constantKey(parent.member, model)
    const isWritten = key === undefined || written.includes(key)
    // The owner of a list and the list itself are truthy, but a length can be 0.
    return isWritten && !isSkippedWrite(parent, next !== undefined)
  }
  if (!isMember(parent)) return false
  const name = constantKey(parent.member, model)
  // A key that only a run can tell may be the next one.
  const canBeNext =
    name === next || (name === undefined && parent.kind === "JS_COMPUTED_MEMBER_EXPRESSION")
  if (next !== undefined && canBeNext) return isDeleted(parent) || resizes(parent, rest, place)
  const call = callOf(parent)
  if (call === undefined) return false
  return isChangedBy(name) || (reorderingMethods.has(name ?? "") && resizes(call, names, place))
}

// The scopes visible from one place form a single chain, so a name and a scope depth
// together tell a binding from another one that shadows it.
function scopeDepth(name: AnyJsIdentifierReference, model: SemanticModel): number | undefined {
  return model.binding(name)?.scope().ancestors().length
}

/** The place inside `node`, before its first child runs. */
function enter(node: AnyJsAstNode, place: Place): Place {
  if (functionScopeKinds.has(node.kind)) {
    const depth = place.model.scope(node)?.ancestors().length ?? 0
    return { ...place, depth, earlier: [] }
  }
  // The end of a loop runs before its next start.
  return loopKinds.has(node.kind) ? { ...place, earlier: [...place.earlier, node] } : place
}

/** The place of the child at `index`, inside the node that `place` entered. */
function childPlace(children: readonly AnyJsAstNode[], index: number, place: Place): Place {
  return { ...place, earlier: [...place.earlier, ...earlierNodes(children, index)] }
}

function changesSize(node: AnyJsAstNode, collection: Collection, place: Place): boolean {
  const { root, names } = collection
  const depth = scopeDepth(root, place.model)
  const isResized = (use: AnyJsAstNode, at: Place) =>
    (use.kind === "JS_REFERENCE_IDENTIFIER" || use.kind === "JS_IDENTIFIER_ASSIGNMENT") &&
    use.text === root.text &&
    scopeDepth(use, place.model) === depth &&
    resizes(use, names, at)
  const find = (current: AnyJsAstNode, at: Place): boolean => {
    if (isResized(current, at)) return true
    const children = current.children()
    const inner = enter(current, at)
    return children.some((child, index) => find(child, childPlace(children, index, inner)))
  }
  // Most nodes change nothing, whatever runs before them. Only the others need the exact order.
  const after = { ...place, depth: Number.POSITIVE_INFINITY }
  return node.descendants(nameUses).some((use) => isResized(use, after)) && find(node, place)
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

/** Reads the `const` called `name` as if `source` were empty. */
function readEmptyName(
  name: AnyJsIdentifierReference,
  source: Collection | undefined,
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
  source: Collection | undefined,
  model: SemanticModel,
  seen: readonly string[] = [],
): EmptyRead {
  const node = unwrap(expression)
  const path = readCollection(node)
  if (path !== undefined && source !== undefined && collectionKey(path) === collectionKey(source)) {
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
  const items = readItems(expected, { ...place, source })
  if (modifiers.length > 0) {
    return modifiers.join() === "not" && matcher === "toEqual" && isLikeEmpty(items)
  }
  if (matcher === "toHaveLength") return numberValue(expected, model) > 0
  if (membershipMatchers.has(matcher)) return expected !== undefined
  if (matcher === "toStrictEqual") return lengthOf(items) > 0
  return matcher === "toEqual" && countFilled(items) > 0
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

function checkStatements(statements: readonly AnyJsAstNode[], start: Place): void {
  const proven = new Map<string, Collection>()
  for (const [index, statement] of statements.entries()) {
    const place = childPlace(statements, index, start)
    if (statement.kind === "JS_FOR_OF_STATEMENT" && statement.awaitToken === undefined) {
      const collection = readCollection(statement.expression)
      const unguarded = collection !== undefined && !proven.has(collectionKey(collection))
      if (
        unguarded &&
        lengthOf(readItems(statement.expression, place)) === 0 &&
        checksItems(statement, start.model)
      ) {
        registerDiagnostic(statement, "information", message)
      }
    }
    for (const [key, collection] of proven) {
      if (changesSize(statement, collection, place)) proven.delete(key)
    }
    const collection = provenCollection(statement, place)
    if (collection !== undefined && !changesSize(statement, collection, place)) {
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
        const run = { model: context.model, depth: 0, earlier: [], seen: [] }
        checkStatements(callback.body.statements, enter(callback, run))
      }
    }
  },
})
