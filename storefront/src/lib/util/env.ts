/** Search engines may index this deployment only when NEXT_PUBLIC_ALLOW_INDEXING=true (set it at go-live, once the domain points here). */
export const allowIndexing = () => process.env.NEXT_PUBLIC_ALLOW_INDEXING === "true"

export const getBaseURL = () => {
  return process.env.NEXT_PUBLIC_BASE_URL || "https://localhost:8000"
}

/** The API's public address (https://api.keencares.com), baked in at build; empty when not set, so the agent-discovery files leave out the API entries. */
export const publicApiURL = () => (process.env.NEXT_PUBLIC_API_URL || "").replace(/\/$/, "")
