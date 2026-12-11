declare const id: string
declare const detail: string
declare const message: string

export function a(): never {
  throw new Error(`Failed to load ${id}`)
}
export function b(): never {
  throw new Error("Failed to parse config: missing name")
}
export function c(): never {
  throw new Error(message)
}
export function d(): never {
  throw new Error(`Something went wrong: ${detail}`)
}
export function e(): never {
  throw new Error("Error: " + detail)
}
export function f(): never {
  throw new Error("Something went wrong while saving the draft")
}
export function g(): never {
  throw new Error("Upload failed: file is larger than 10 MB")
}
class Warning {
  constructor(readonly text: string) {}
}
export function h(): never {
  throw new Warning("failed")
}
export function i(): never {
  throw new Error("Failed!!")
}
export function j(): Promise<never> {
  return Promise.reject(new Error("Request to /users timed out"))
}
export function k(): never {
  throw new ErrorBoundary("oops")
}
class ErrorBoundary {
  constructor(readonly text: string) {}
}
