// Syntax helpers for rules that look at calls and the function around them.
import type { AnyJsAstNode } from "@biomejs/runtime/plugin"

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

/** The nearest function around `node`, or the module when it sits at the top level. */
export function enclosingScope(node: AnyJsAstNode): AnyJsAstNode | undefined {
  const ancestors = node.ancestors()
  return ancestors.find((ancestor) => functionKinds.has(ancestor.kind)) ?? ancestors.at(-1)
}
