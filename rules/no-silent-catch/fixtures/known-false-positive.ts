declare function loadConfig(): void

export function fallsBackToDefaults(): void {
  try {
    loadConfig()
  } catch {
    console.warn("config missing, using defaults")
  }
}
