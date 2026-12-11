import { readFileSync, writeFileSync } from "node:fs"
import { join } from "node:path"

declare const Bun: { file(path: string): { text(): Promise<string>; exists(): Promise<boolean> } }

export function loadConfig(): Record<string, string> {
  const config: Record<string, string> = {}
  for (const line of readFileSync("config.json", "utf8").split("\n")) {
    const [key = "", value = ""] = line.split("=")
    config[key] = value
  }
  return config
}

export function exampleKeys(root: string): string[] {
  const text = readFileSync(join(root, ".env.example"), "utf8")
  return text.split("\n").map((line) => line.split("=")[0] ?? "")
}

export function sampleKeys(): Map<string, string> {
  const lines = readFileSync(".env.sample", "utf8").split("\n")
  return new Map(lines.map((line) => [line, ""]))
}

export function readDirenv(): Record<string, string> {
  return Object.fromEntries(readFileSync(".envrc", "utf8").split("\n").map((line) => [line, ""]))
}

export function copyEnv(target: string): void {
  writeFileSync(target, readFileSync(".env"))
}

export async function envLineCount(): Promise<number> {
  return (await Bun.file(".env").text()).split("\n").length
}

export async function hasEnv(): Promise<boolean> {
  process.env.CHECKED = "1"
  return Bun.file(".env").exists()
}

export function setFromArgs(args: string[]): void {
  const pairs = readFileSync("args.txt", "utf8").split("\n")
  for (const arg of [...args, ...pairs]) {
    const [key = "", value = ""] = arg.split("=")
    process.env[key] = value
  }
}
