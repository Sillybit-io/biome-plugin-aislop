import { readdir } from "node:fs/promises"

export async function draftNames(folder: string): Promise<string[]> {
  try {
    return await readdir(folder)
  } catch {
    return []
  }
}
