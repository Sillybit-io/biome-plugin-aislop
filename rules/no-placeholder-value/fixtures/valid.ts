declare const path: string

export const label = "your account"
export const size = "xxxl"
export const hint = "Change me later in settings"
export const name = "your-name"
export const key = process.env.API_KEY ?? ""
export const field = { placeholder: "your-api-key-here" }
export const docs = { example: "https://api.example.com/v1", description: "<your token>" }
export const input = { "label": "YOUR_API_KEY", hint: "/path/to/your/config" }
export class Form {
  placeholder = "changeme"
}
export const base = new URL(path, "http://example.com")
export const mask = "xxxx"
export const upper = "XXXXX"
export const site = "https://example.com.au/shop"
export const other = "https://myexample.com"
export const relative = "src/path/to/your/file"
