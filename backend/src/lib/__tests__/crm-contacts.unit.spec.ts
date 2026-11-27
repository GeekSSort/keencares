import { readContacts } from "../crm"
import { stoppedPhones } from "../refills"

/** a contact service with `n` rows, newest first, that pages like the real one (and returns 15 rows when no `take` is given) */
function service(rows: { id: string; phone: string; how: string; created_at: Date }[]) {
  const calls: { skip?: number; take?: number }[] = []
  return {
    calls,
    container: { resolve: () => ({ listContacts: async (_f: unknown, o: { skip?: number; take?: number }) => { calls.push(o); const skip = o.skip ?? 0; return rows.slice(skip, skip + (o.take ?? 15)) } }) } as any,
  }
}

describe("readContacts reads every contact row, not the newest 10,000", () => {
  it("returns more than 10,000 rows, so the oldest 'stop' still counts", async () => {
    const rows = Array.from({ length: 12_500 }, (_, i) => ({ id: `c${String(i).padStart(6, "0")}`, phone: `01700${String(i).padStart(6, "0")}`, how: "sms", created_at: new Date(2026, 0, 1, 0, 0, 12_500 - i) }))
    // the customer who asked to be left alone wrote that a year ago: the very last row
    rows[rows.length - 1] = { id: "c_stop", phone: "01711111111", how: "stop", created_at: new Date(2025, 0, 1) }
    const { container, calls } = service(rows)
    const all = await readContacts(container)
    expect(all).toHaveLength(12_500)
    expect(calls.length).toBeGreaterThan(10) // paged, 1,000 at a time
    expect(stoppedPhones(all as any).has("01711111111")).toBe(true)
  })
  it("an empty table is an empty list", async () => {
    expect(await readContacts(service([]).container)).toEqual([])
  })
})
