import { request } from "@playwright/test"
import { ENV } from "./config/env"

/** Fail fast, with a useful message, when the apps are not running. */
export default async function globalSetup() {
  const ctx = await request.newContext()
  const check = async (name: string, url: string, hint: string) => {
    const res = await ctx.get(url, { timeout: 15_000, maxRedirects: 5 }).catch(() => null)
    if (!res || res.status() >= 500) throw new Error(`${name} is not reachable at ${url}. ${hint}`)
  }
  await check("Backend", `${ENV.backend}/health`, "Start the stack with: bash e2e/run.sh (or bash dev.sh)")
  await check("Storefront", `${ENV.storefront}/${ENV.country}`, "Start the stack with: bash e2e/run.sh (or bash dev.sh)")
  if (ENV.mocks) {
    await check("Mock gateway server", `${ENV.mocksUrl}/_log`, "Start it with: node tools/mock-gateways/server.js")
  }
  await ctx.dispose()
}
