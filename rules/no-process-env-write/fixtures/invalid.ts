declare const key: string
declare const value: string
declare function makeId(): string
declare function test(name: string, fn: () => void): void
process.env[key] = value
process.env.BUILD ||= makeId()
process.env.MODE = "test"
process.env.PORT ??= "3000"
process.env.DEBUG &&= "1"
delete process.env.TOKEN
delete process.env[key]
Object.assign(process.env, { REGION: "eu" })
export function configure(): void {
  process.env.NODE_ENV = "production"
}
test("reads the zone", () => {
  process.env.TZ = "UTC"
})
