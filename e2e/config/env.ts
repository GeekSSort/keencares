import fs from "node:fs"
import path from "node:path"

/** Minimal .env reader (KEY=value lines). Real environment variables win. */
function loadEnvFile(file: string) {
  if (!fs.existsSync(file)) return
  for (const line of fs.readFileSync(file, "utf8").split("\n")) {
    const m = line.match(/^\s*([A-Z0-9_]+)\s*=\s*(.*)\s*$/)
    if (m && process.env[m[1]] === undefined) process.env[m[1]] = m[2].replace(/^["']|["']$/g, "")
  }
}

const root = path.resolve(__dirname, "..")
loadEnvFile(path.join(root, ".env"))
// the publishable key the storefront already uses, for direct Store API calls
loadEnvFile(path.join(root, "..", "storefront", ".env.local"))

export const ENV = {
  storefront: process.env.E2E_STOREFRONT_URL || "http://localhost:8000",
  backend: process.env.E2E_BACKEND_URL || "http://localhost:9000",
  mocksUrl: process.env.E2E_MOCKS_URL || "http://localhost:4010",
  country: process.env.E2E_COUNTRY || "bd",
  /** true only when the backend talks to the mock SMS / courier server */
  mocks: process.env.E2E_MOCKS === "1",
  publishableKey: process.env.NEXT_PUBLIC_MEDUSA_PUBLISHABLE_KEY || "",
  adminEmail: process.env.E2E_ADMIN_EMAIL || "",
  adminPassword: process.env.E2E_ADMIN_PASSWORD || "",
}

export const hasAdmin = () => !!(ENV.adminEmail && ENV.adminPassword)
