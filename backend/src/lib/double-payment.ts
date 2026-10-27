/**
 * Gateway attempts that were paid, beyond the first: money taken twice for one bag (two payment pages open and
 * both paid). Each paid attempt has its own val_id; the same attempt reported twice counts once.
 */
export function extraPaid<T extends { status?: unknown; val_id?: unknown }>(attempts: T[], paid = ["VALID", "VALIDATED"]): T[] {
  const seen = new Set<string>()
  const ok = attempts.filter((a) => {
    const id = String(a.val_id)
    if (!paid.includes(String(a.status)) || seen.has(id)) return false
    seen.add(id)
    return true
  })
  return ok.slice(1)
}
