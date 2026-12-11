type Foo = { a: number }
declare const x: string

export const a = x as unknown as Foo
export const b = x as any as Foo
export const c = [x as unknown as Foo]
