/** Dhaka days. A leaf file: modules may import it. */

/** Midnight in Dhaka (UTC+6 all year, no daylight saving), `daysAgo` days back; 0 = the start of today. */
export function dhakaMidnight(daysAgo = 0) {
  const d = new Date(Date.now() + 6 * 3600_000)
  return new Date(Date.UTC(d.getUTCFullYear(), d.getUTCMonth(), d.getUTCDate() - daysAgo) - 6 * 3600_000)
}
/** The calendar day in Dhaka that a moment falls on, as YYYY-MM-DD. */
export const dhakaDay = (at: string | Date) => new Date(new Date(at).getTime() + 6 * 3600_000).toISOString().slice(0, 10)
