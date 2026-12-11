export function asType<T>(value: object): T {
  return value as unknown as T
}
