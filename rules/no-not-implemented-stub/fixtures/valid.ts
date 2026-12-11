function noopHandler() { throw new Error("not implemented") }

export const mockFetch = (): never => {
  throw new Error("not implemented")
}

export class FakeStore {
  stubRead(): string {
    throw new Error("TODO")
  }
}

export function find(id: string): string {
  if (id === "") throw new Error("user not found")
  throw new Error("todos not loaded")
}

export const handler = noopHandler

export function loadTodo(id: string): string {
  if (id === "") throw new Error("Todo item not found")
  throw new Error("cannot load the todo list")
}

export abstract class Shape {
  area(): number {
    throw new Error("not implemented")
  }
}

export function draw(): void {
  throw new Error("draw() is not implemented; override it in a subclass")
}

export function encode(codec: string): void {
  if (codec === "") throw new Error("not implemented on this platform")
  throw new Error("not implemented: unsupported codec")
}

export function createFakeClock(): number {
  throw new Error("not implemented")
}

export const useMockApi = (): never => {
  throw new Error("not implemented")
}

export class InMemoryMockStore {
  read(): string {
    throw new Error("not implemented")
  }
}
