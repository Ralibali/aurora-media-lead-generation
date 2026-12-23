// Small wrapper: private browsing and full storage must never stop the app.
const PREFIX = "halsa.";
export function recall<T>(name: string): T | null {
  try { return JSON.parse(localStorage.getItem(PREFIX + name) ?? "null") as T | null; } catch { return null; }
}
export function remember(name: string, value: unknown) {
  try { localStorage.setItem(PREFIX + name, JSON.stringify(value)); } catch { /* The app still works from memory. */ }
}
export function forget(...names: string[]) {
  for (const name of names) try { localStorage.removeItem(PREFIX + name); } catch { /* Nothing was stored. */ }
}
