import type { AnyJsAstNode, AnyJsExpression, JsCallExpression } from "@biomejs/runtime/plugin"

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

/** The `expect(...)` call that `matcher` is called on, with no `.not` or other modifier between. */
export function expectCall(matcher: AnyJsExpression | undefined): JsCallExpression | undefined {
  if (matcher?.kind !== "JS_STATIC_MEMBER_EXPRESSION") return undefined
  const call = matcher.object
  if (call?.kind !== "JS_CALL_EXPRESSION") return undefined
  const callee = call.callee
  if (callee?.kind !== "JS_IDENTIFIER_EXPRESSION") return undefined
  return callee.name?.valueToken === "expect" ? call : undefined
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
