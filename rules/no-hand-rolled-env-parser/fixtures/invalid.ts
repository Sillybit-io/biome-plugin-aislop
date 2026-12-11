import fs, { readFileSync } from "node:fs"
import { join } from "node:path"

declare const Bun: { file(path: string): { text(): Promise<string> } }

export function loadEnv(): void {
  const text = readFileSync(".env", "utf8")
  for (const line of text.split("\n")) {
    const [key, value] = line.split("=")
    if (key !== undefined) process.env[key] = value
  }
}

export function parseEnv(root: string): Record<string, string> {
  const vars: Record<string, string> = {}
  const lines = fs.readFileSync(join(root, ".env"), "utf8").split(/\r?\n/)
  for (const line of lines) {
    const at = line.indexOf("=")
    vars[line.slice(0, at)] = line.slice(at + 1)
  }
  return vars
}

export async function loadLocalEnv(root: string): Promise<Map<string, string>> {
  const text = await Bun.file(`${root}/.env.local`).text()
  return new Map(text.split("\n").map((line) => line.split("=") as [string, string]))
}

export const env = Object.fromEntries(
  readFileSync(".env.production", "utf8")
    .split("\n")
    .map((line) => line.split("=")),
)

export function applyEnv(): void {
  const parsed = new Map<string, string>()
  readFileSync("./.env", "utf8")
    .split("\r\n")
    .forEach((line) => {
      const [key = "", value = ""] = line.split("=")
      parsed.set(key, value)
    })
  Object.assign(process.env, Object.fromEntries(parsed))
}

export function setMode(): void {
  const mode = readFileSync(".env.test", "utf8").split("\n")[0]
  process.env.MODE = mode
}
