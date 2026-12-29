import type {
  AnyJsAstNode,
  AnyJsExpression,
  JsComputedMemberExpression,
  JsParenthesizedExpression,
  JsStaticMemberExpression,
  TsAsExpression,
  TsNonNullAssertionExpression,
  TsSatisfiesExpression,
  TsTypeAssertionExpression,
} from "@biomejs/runtime/plugin"

type Wrapper =
  | JsParenthesizedExpression
  | TsNonNullAssertionExpression
  | TsAsExpression
  | TsSatisfiesExpression
  | TsTypeAssertionExpression
type Assertion = {
  actual: AnyJsAstNode | undefined
  /** The names between `expect(...)` and the matcher, the last one first. */
  modifiers: string[]
  matcher: string
  expected: readonly AnyJsAstNode[]
}

export const functionKinds = new Set([
  "JS_FUNCTION_DECLARATION",
  "JS_FUNCTION_EXPRESSION",
  "JS_ARROW_FUNCTION_EXPRESSION",
  "JS_METHOD_CLASS_MEMBER",
  "JS_METHOD_OBJECT_MEMBER",
  "JS_GETTER_CLASS_MEMBER",
  "JS_GETTER_OBJECT_MEMBER",
  "JS_CONSTRUCTOR_CLASS_MEMBER",
])

/** The member name of `object.member`, or undefined for any other node. */
export function memberName(node: AnyJsAstNode | undefined): string | undefined {
  if (node?.kind !== "JS_STATIC_MEMBER_EXPRESSION") return undefined
  return node.member?.kind === "JS_NAME" ? node.member.valueToken : undefined
}

export function ungroup(expression: AnyJsExpression | undefined): AnyJsExpression | undefined {
  let current = expression
  while (current?.kind === "JS_PARENTHESIZED_EXPRESSION") current = current.expression
  return current
}

/** True for parentheses and for type syntax that a run ignores, such as `value!`. */
export function isWrapper(node: AnyJsAstNode | undefined): node is Wrapper {
  return (
    node?.kind === "JS_PARENTHESIZED_EXPRESSION" ||
    node?.kind === "TS_NON_NULL_ASSERTION_EXPRESSION" ||
    node?.kind === "TS_AS_EXPRESSION" ||
    node?.kind === "TS_SATISFIES_EXPRESSION" ||
    node?.kind === "TS_TYPE_ASSERTION_EXPRESSION"
  )
}

export function unwrap(node: AnyJsAstNode | undefined): AnyJsAstNode | undefined {
  return isWrapper(node) ? unwrap(node.expression) : node
}

export function isMember(
  node: AnyJsAstNode | undefined,
): node is JsStaticMemberExpression | JsComputedMemberExpression {
  return (
    node?.kind === "JS_STATIC_MEMBER_EXPRESSION" || node?.kind === "JS_COMPUTED_MEMBER_EXPRESSION"
  )
}

/** The value of a number literal in any notation, or NaN for any other node. */
export function numericValue(node: AnyJsAstNode | undefined): number {
  if (node?.kind !== "JS_NUMBER_LITERAL_EXPRESSION") return Number.NaN
  return Number(node.valueToken?.replaceAll("_", ""))
}

/** The text of `"key"`, `'key'` or an untagged template without substitutions. */
export function staticText(node: AnyJsAstNode | undefined): string | undefined {
  if (node?.kind === "JS_STRING_LITERAL_EXPRESSION") return node.valueToken?.slice(1, -1)
  if (node?.kind !== "JS_TEMPLATE_EXPRESSION" || node.tag !== undefined) return undefined
  const [chunk, ...rest] = node.elements
  if (chunk === undefined) return ""
  if (rest.length > 0 || chunk.kind !== "JS_TEMPLATE_CHUNK_ELEMENT") return undefined
  return chunk.templateChunkToken
}

/** The member name of `object.member`, `object["member"]` or ``object[`member`]``. */
export function propertyName(node: AnyJsAstNode | undefined): string | undefined {
  if (node?.kind === "JS_COMPUTED_MEMBER_EXPRESSION") return staticText(node.member)
  return memberName(node)
}

/** The names in `object.member`; `loose` adds `(console.warn)` and ``console[`warn`]``. */
export function memberCall(
  callee: AnyJsExpression | undefined,
  options: { loose?: boolean } = {},
): { object: string; member: string } | undefined {
  const loose = options.loose === true
  const node = loose ? ungroup(callee) : callee
  if (node?.kind === "JS_COMPUTED_MEMBER_EXPRESSION") {
    if (!loose) return undefined
  } else if (node?.kind !== "JS_STATIC_MEMBER_EXPRESSION") {
    return undefined
  }
  const target = loose ? ungroup(node.object) : node.object
  const object = target?.kind === "JS_IDENTIFIER_EXPRESSION" ? target.name?.valueToken : undefined
  const member = propertyName(node)
  if (object === undefined || member === undefined) return undefined
  return { object, member }
}

/** The parts of `expect(actual).<modifiers>.<matcher>(expected)`, with any part grouped. */
export function readAssertion(node: AnyJsAstNode | undefined): Assertion | undefined {
  const call = unwrap(node)
  const callee = call?.kind === "JS_CALL_EXPRESSION" ? unwrap(call.callee) : undefined
  if (call?.kind !== "JS_CALL_EXPRESSION" || !isMember(callee)) return undefined
  const matcher = propertyName(callee)
  if (matcher === undefined) return undefined
  const modifiers: string[] = []
  let subject = unwrap(callee.object)
  while (isMember(subject)) {
    modifiers.push(propertyName(subject) ?? "")
    subject = unwrap(subject.object)
  }
  if (subject?.kind !== "JS_CALL_EXPRESSION") return undefined
  const name = unwrap(subject.callee)
  if (name?.kind !== "JS_IDENTIFIER_EXPRESSION" || name.name?.valueToken !== "expect") {
    return undefined
  }
  const actual = subject.arguments?.args[0]
  return { actual, modifiers, matcher, expected: call.arguments?.args ?? [] }
}

const testFolders = new Set(["__tests__", "test", "tests", "e2e"])

/** True for a `.test.` or `.spec.` file, or a file under a test folder. */
export function isTestFile(path: string): boolean {
  const folders = path.split(/[\\/]/)
  const fileName = folders.pop() ?? ""
  if (fileName.includes(".test.") || fileName.includes(".spec.")) return true
  return folders.some((folder) => testFolders.has(folder))
}

/** The nearest function around `node`, or the module when it sits at the top level. */
export function enclosingScope(node: AnyJsAstNode): AnyJsAstNode | undefined {
  const ancestors = node.ancestors()
  return ancestors.find((ancestor) => functionKinds.has(ancestor.kind)) ?? ancestors.at(-1)
}
