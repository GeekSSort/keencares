/** Environment and the shop's own addresses. A leaf file: modules may import it. */
export const env = (key: string, fallback = "") => process.env[key] ?? fallback

export const storefrontUrl = () => env("STOREFRONT_URL", "http://localhost:8000").replace(/\/$/, "")
export const backendUrl = () => env("MEDUSA_BACKEND_URL", "http://localhost:9000").replace(/\/$/, "")
export const countryPath = () => env("STORE_COUNTRY", "bd")
