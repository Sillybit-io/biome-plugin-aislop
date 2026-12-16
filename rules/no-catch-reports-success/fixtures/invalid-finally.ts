declare function work(): void

export function onlyTrue(): boolean {
  try {
    work()
    return true
  } catch {
    return true
  } finally {
    work()
  }
}

export function noReturn(): boolean {
  try {
    work()
  } catch {
    return (true)
  } finally {
    work()
  }
  return false
}
