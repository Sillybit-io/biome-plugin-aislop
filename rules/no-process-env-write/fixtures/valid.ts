declare function beforeAll(fn: () => void): void
declare function beforeEach(fn: () => void): void
declare function afterAll(fn: () => void): void
declare function afterEach(fn: () => void): void
declare const options: { env: Record<string, string | undefined> }
declare const saved: string | undefined

export const port = process.env.PORT ?? "3000"
export const mode = process.env["MODE"]
export const isCi = process.env.CI === "true"
export const env = { ...process.env }
export const copy = Object.assign({}, process.env)
options.env.PORT = "8080"
delete options.env.TOKEN
Object.assign(options.env, { REGION: "eu" })
beforeEach(() => {
  process.env.TZ = "UTC"
})
beforeAll(() => {
  process.env.MODE ??= "test"
  Object.assign(process.env, { REGION: "eu" })
})
afterEach(() => {
  delete process.env.TZ
})
afterAll(() => {
  process.env.MODE = saved
})
