import Medusa from "@medusajs/js-sdk"
import { inBangla } from "./server-words.js"

export const sdk = new Medusa({
  baseUrl: import.meta.env.VITE_BACKEND_URL || "/",
  debug: import.meta.env.DEV,
  auth: { type: "session" },
})

// the shop's own screens show what the server refused in the shop's language (see server-words.ts)
const fetchFromShop = sdk.client.fetch.bind(sdk.client)
sdk.client.fetch = (async (...args: Parameters<typeof fetchFromShop>) => {
  try {
    return await fetchFromShop(...args)
  } catch (e: any) {
    if (e?.message && localStorage.getItem("kc-lang") === "bn") e.message = inBangla(e.message)
    throw e
  }
}) as typeof sdk.client.fetch
