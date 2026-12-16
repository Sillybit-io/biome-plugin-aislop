import type { AnyJsAstNode, AnyJsExpression } from "@biomejs/runtime/plugin"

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

function stringKey(node: AnyJsExpression | undefined): string | undefined {
  if (node?.kind !== "JS_STRING_LITERAL_EXPRESSION") return undefined
  return node.valueToken?.slice(1, -1)
}

/** The names in `object.member`, or with `literalKeys` `object["member"]`, for a plain identifier. */
export function memberCall(
  callee: AnyJsExpression | undefined,
  options: { literalKeys?: boolean } = {},
): { object: string; member: string } | undefined {
  if (callee?.kind === "JS_COMPUTED_MEMBER_EXPRESSION") {
    if (options.literalKeys !== true) return undefined
  } else if (callee?.kind !== "JS_STATIC_MEMBER_EXPRESSION") {
    return undefined
  }
  const object =
    callee.object?.kind === "JS_IDENTIFIER_EXPRESSION" ? callee.object.name?.valueToken : undefined
  const member =
    callee.kind === "JS_COMPUTED_MEMBER_EXPRESSION" ? stringKey(callee.member) : memberName(callee)
  if (object === undefined || member === undefined) return undefined
  return { object, member }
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
