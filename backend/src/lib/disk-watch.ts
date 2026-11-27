/**
 * The server's one disk holds the database, the Redis file, the uploads, the logs and the backups. Redis was watched; the disk was not: a full disk
 * stops Postgres from writing and the shop with it, with no warning. These pure helpers decide when the owner should hear about it (job `kc-disk-watch`).
 */
export type DiskUse = { totalBytes: number; freeBytes: number }

/** The fraction of the disk that is free, 0 to 1 (1 when the size is unknown). */
export const freeFraction = (d: DiskUse): number => (d.totalBytes > 0 ? Math.max(0, Math.min(1, d.freeBytes / d.totalBytes)) : 1)

/** True when less than `limit` (default 15%) is free and the owner has not been told within `quietMs` (default 6 hours). */
export function diskShouldAlert(d: DiskUse, lastAlertAt: number | null, now: number, limit = 0.15, quietMs = 6 * 3600_000): boolean {
  if (freeFraction(d) >= limit) return false
  return lastAlertAt === null || now - lastAlertAt >= quietMs
}
