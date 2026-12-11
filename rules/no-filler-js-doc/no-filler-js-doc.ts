// Reports JSDoc blocks whose text only repeats the names they document.
import { ast, defineRule, registerDiagnostic } from "@biomejs/runtime/plugin"
import { commentText, forEachComment, withoutJsDocExamples } from "../shared/comments.ts"

const fillerReturns = new Set(["the result", "the value", "the data"])

const message =
  "aislop/noFillerJsDoc: this JSDoc only repeats the names it documents. Delete the filler, or say what the code does not show."

function normalized(text: string): string {
  return text.toLowerCase().replace(/\s+/g, " ").trim().replace(/\.$/, "").trim()
}

/** Splits a parameter name such as `userId`, `user_id` or `HTTPServer` into lowercase words. */
function nameWords(name: string): string {
  return name
    .replace(/([a-z0-9])([A-Z])/g, "$1 $2")
    .replace(/([A-Z]+)([A-Z][a-z])/g, "$1 $2")
    .replace(/[_\-.$]+/g, " ")
    .toLowerCase()
    .trim()
}

/** Drops a leading `{Type}`, counting nested braces. */
function withoutType(text: string): string {
  const rest = text.trimStart()
  if (!rest.startsWith("{")) return rest
  let depth = 0
  for (let index = 0; index < rest.length; index++) {
    if (rest[index] === "{") depth++
    if (rest[index] === "}") depth--
    if (depth === 0) return rest.slice(index + 1).trimStart()
  }
  return ""
}

function isFillerParam(body: string): boolean {
  const match = /^\[?([\w$.]+)(?:=[^\]\s]*)?\]?\s*(?:-\s*)?([\s\S]*)$/u.exec(withoutType(body))
  const name = match?.[1]
  const description = normalized(match?.[2] ?? "")
  if (name === undefined || description === "") return false
  const lastSegment = name.split(".").at(-1) ?? name
  return [nameWords(name), nameWords(lastSegment)].some((words) =>
    [words, `the ${words}`, `a ${words}`].includes(description),
  )
}

function isFillerReturns(body: string): boolean {
  return fillerReturns.has(normalized(withoutType(body).replace(/^-\s*/, "")))
}

/** Joins each block tag with its continuation lines, so a wrapped description stays whole. */
function blockTags(text: string): string[] {
  const tags: string[] = []
  for (const line of text.split("\n")) {
    if (line.startsWith("@")) tags.push(line)
    else if (tags.length > 0) tags[tags.length - 1] += ` ${line}`
  }
  return tags
}

function isFiller(text: string): boolean {
  const firstLine = text.split("\n").find((line) => line !== "") ?? ""
  if (/^this function is used to\b/i.test(firstLine)) return true
  return blockTags(text).some((tag) => {
    const param = /^@param\s+([\s\S]*)$/.exec(tag)
    if (param?.[1] !== undefined) return isFillerParam(param[1])
    const returns = /^@returns?\s+([\s\S]*)$/.exec(tag)
    return returns?.[1] !== undefined && isFillerReturns(returns[1])
  })
}

export const noFillerJsDoc = defineRule({
  query: ast("JS_MODULE", "JS_SCRIPT"),
  run(root) {
    forEachComment(root, (comment) => {
      if (!comment.text.startsWith("/**") || comment.text.startsWith("/**/")) return
      if (isFiller(withoutJsDocExamples(commentText(comment)))) {
        registerDiagnostic(comment, "information", message)
      }
    })
  },
})
