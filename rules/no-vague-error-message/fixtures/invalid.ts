export function a(): never {
  throw new Error("Something went wrong")
}
export function b(): never {
  throw new Error("An error occurred.")
}
export function c(): never {
  throw new TypeError('unknown error')
}
export function d(): never {
  throw new Error("Internal error!")
}
export function e(): never {
  throw new RangeError("Unexpected error")
}
export function f(): never {
  throw new Error("Operation failed.")
}
export function g(): never {
  throw new Error("Error")
}
export function h(): never {
  throw new Error("failed")
}
export function i(): never {
  throw new Error("Failure")
}
export function j(): never {
  throw new Error("Oops!")
}
export function k(): never {
  throw new Error("whoops")
}
export function l(): Promise<never> {
  return Promise.reject(new Error("Something went wrong."))
}
class HttpError extends Error {}
export function m(): never {
  throw new HttpError("Failed")
}
