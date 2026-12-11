export function load(): string {
  throw new Error("not implemented")
}

export async function save(): Promise<void> {
  throw new Error(`TODO: write the save path`)
}

export const parse = (): number => {
  throw new Error("Not yet implemented")
}

export class Store {
  read(): string {
    throw new Error("implement me")
  }
}

export function sync(): void {
  throw new Error("TODO")
}
