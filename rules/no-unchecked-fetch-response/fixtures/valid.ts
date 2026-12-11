declare const url: string
declare function refetch(): Promise<Response>
declare function prefetchUser(id: string): Promise<Response>

export async function refetchIsNotFetch(): Promise<unknown> {
  const res = await refetch()
  await prefetchUser("1")
  return res.json()
}

export async function throwsWhenNotOk(): Promise<unknown> {
  const res = await fetch(url)
  if (!res.ok) throw new Error(`request failed with ${res.status}`)
  return res.json()
}

export async function checksStatus(): Promise<string> {
  const res = await fetch(url)
  if (res.status === 404) return ""
  return res.text()
}

export function thenChecksOk(): Promise<unknown> {
  return fetch(url).then((res) => {
    if (!res.ok) throw new Error("request failed")
    return res.json()
  })
}

/**
 * Loads the user.
 *
 * @example
 * const user = await (await fetch("/api/user")).json()
 */
export async function jsDocExample(): Promise<Response> {
  return fetch(url)
}

export async function localFetch(fetch: (input: string) => Promise<Response>): Promise<unknown> {
  return (await fetch(url)).json()
}

export async function bodyNotRead(): Promise<Headers> {
  const res = await fetch(url)
  return res.headers
}
