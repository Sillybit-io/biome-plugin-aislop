import { z } from "zod"
import * as m from "node:path"
import d from "node:fs"

export function first<T>(items: T[]): T | undefined {
  return items[0]
}
export type Box<K> = { key: K }
export const schema = z.string()
export const separator = m.sep
export const exists = d.existsSync
export const pairs = [1, 2].map((_, index) => index)
export const $ = (selector: string) => selector
export const config = { a: 1, b: 2 }
export const id = 3
export function sum(left: number, right: number): number {
  return left + right
}
