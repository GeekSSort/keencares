import { useMemo } from "react"

/**
 * A key for what is about to be saved, sent with it: the same content keeps its key, so a double press saves once (lib/once.ts on the
 * server); changed content gets a new one. Not `crypto.randomUUID`: that needs https, and the shop is also reached on a plain address.
 */
export const useRequestKey = (...content: unknown[]) => useMemo(() => `${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 10)}`, [JSON.stringify(content)])
