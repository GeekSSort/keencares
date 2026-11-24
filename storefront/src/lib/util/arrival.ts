/** Estimated arrival dates in Dhaka time ("Thu 26 Nov - Fri 27 Nov"); orders placed after 5 pm ship the next day. `short` is the phone form ("26-27 Nov"). */
export function arrival(loc: string, minDays: number, maxDays: number, short = false) {
  const now = new Date(new Date().toLocaleString("en-US", { timeZone: "Asia/Dhaka" }))
  // orders after 5pm ship next day
  const start = new Date(now)
  if (now.getHours() >= 17) start.setDate(start.getDate() + 1)
  const fmt = (d: Date) => d.toLocaleDateString(loc, { weekday: "short", day: "numeric", month: "short" })
  const a = new Date(start); a.setDate(a.getDate() + minDays)
  const b = new Date(start); b.setDate(b.getDate() + maxDays)
  if (!short) return minDays === maxDays ? fmt(a) : `${fmt(a)} - ${fmt(b)}`
  // phones: "5-6 Oct" (or "30 Sep - 2 Oct"), short enough to share a line with the place and the fee
  const dm = (d: Date) => d.toLocaleDateString(loc, { day: "numeric", month: "short" })
  if (minDays === maxDays) return dm(a)
  return a.getMonth() === b.getMonth() ? `${a.getDate()}-${dm(b)}` : `${dm(a)} - ${dm(b)}`
}
