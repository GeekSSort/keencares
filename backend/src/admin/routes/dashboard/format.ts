export const short = (n: number) => (n >= 100000 ? `৳${(n / 100000).toFixed(n >= 1000000 ? 0 : 1)}L` : n >= 1000 ? `৳${Math.round(n / 1000)}k` : `৳${Math.round(n)}`)
export const dayLabel = (iso: string, long = false) => new Date(iso + "T00:00:00Z").toLocaleDateString("en-GB", long ? { weekday: "short", day: "numeric", month: "short", timeZone: "UTC" } : { day: "numeric", month: "short", timeZone: "UTC" })

/** A rate as a whole percent; "–" until there is anything to count. */
export const rate = (n: number | null) => (n === null ? "–" : `${n}%`)
export const month = (ym: string) => new Date(ym + "-01T00:00:00Z").toLocaleDateString("en-GB", { month: "short", year: "numeric", timeZone: "UTC" })
