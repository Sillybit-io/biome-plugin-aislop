declare const url: string

export async function inlineRead(): Promise<unknown> {
  const data = await (await fetch(url)).json()
  return data
}

export async function boundResponse(): Promise<string> {
  const res = await fetch(url, { method: "POST" })
  return res.text()
}

export function thenCallback(): Promise<unknown> {
  return fetch(url).then((response) => response.json())
}

export const arrowBlob = async (): Promise<Blob> => (await fetch(url)).blob()

export class Loader {
  async bytes(): Promise<ArrayBuffer> {
    const response = await fetch(url)
    const buffer = await response.arrayBuffer()
    return buffer
  }
}
