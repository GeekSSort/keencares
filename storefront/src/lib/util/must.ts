/**
 * Turns a bag action's returned `{ error }` back into a thrown Error, in the browser, so callers keep their
 * try/catch and `e.message`. The actions return the message because a thrown server-action error loses it in a
 * production build (see ActionResult in lib/data/cart.ts).
 */
export async function must<T extends { error?: string }>(result: Promise<T>): Promise<T> {
  const r = await result
  if (r?.error) throw new Error(r.error)
  return r
}
