type Foo = { a: number }
declare const x: unknown
declare const stub: () => void

export const a = x as Foo
export const b = [1] as const
export const c = x as unknown
export const request = {} as unknown as Request
export const list = [] as unknown as Foo
export const timer = (() => stub) as unknown as typeof setTimeout
export const run = (function () {}) as unknown as Foo
export const make = (() => stub) as any as Foo
