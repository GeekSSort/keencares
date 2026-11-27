// the desktop app's queue of offline sales (desktop/till-queue.js) is plain functions, so it is tested here with the server's other copied rules
// eslint-disable-next-line @typescript-eslint/no-var-requires
const { pickBatch, readQueue } = require("../../../../desktop/till-queue") as {
  pickBatch: (pending: { offline_id: string; error?: string }[], n?: number) => { offline_id: string; error?: string }[]
  readQueue: (main: string | null, backup: string | null) => { queue: { next: number; pending: unknown[]; sent: unknown[] }; problem: string }
}

describe("pickBatch: a sale the server refused does not block the ones behind it", () => {
  const sale = (id: string, error?: string) => ({ offline_id: id, ...(error ? { error } : {}) })
  it("sends fresh sales oldest first", () => {
    expect(pickBatch([sale("a"), sale("b"), sale("c")], 2).map((s) => s.offline_id)).toEqual(["a", "b"])
  })
  it("twenty refused sales at the head no longer stop sale 21 (they go to the back and are still retried)", () => {
    const refused = Array.from({ length: 20 }, (_, i) => sale(`bad${i}`, "A product is no longer in the catalogue"))
    const pending = [...refused, sale("good1"), sale("good2")]
    const batch = pickBatch(pending, 20).map((s) => s.offline_id)
    expect(batch.slice(0, 2)).toEqual(["good1", "good2"])
    expect(batch).toHaveLength(20)
    expect(batch.slice(2)).toEqual(refused.slice(0, 18).map((s) => s.offline_id))
  })
  it("with only refused sales it still retries them, and an empty queue is an empty batch", () => {
    expect(pickBatch([sale("x", "e")], 20).map((s) => s.offline_id)).toEqual(["x"])
    expect(pickBatch([], 20)).toEqual([])
  })
})

describe("readQueue: a damaged file is not an empty queue", () => {
  const good = JSON.stringify({ next: 5, pending: [{ offline_id: "a" }], sent: [] })
  it("reads the main file", () => {
    expect(readQueue(good, null)).toEqual({ queue: { next: 5, pending: [{ offline_id: "a" }], sent: [] }, problem: "" })
  })
  it("no file at all is a new queue, silently", () => {
    expect(readQueue(null, null)).toEqual({ queue: { next: 1, pending: [], sent: [] }, problem: "" })
  })
  it("a missing main file falls back to the backup without a complaint", () => {
    expect(readQueue(null, good).queue.pending).toHaveLength(1)
  })
  it("a damaged main file uses the backup and says so (it used to read as no sales, and the next save wiped them)", () => {
    const r = readQueue("{not json", good)
    expect(r.queue.pending).toHaveLength(1)
    expect(r.problem).toMatch(/last good copy/)
  })
  it("a damaged file with no usable backup reports it loudly instead of pretending nothing is waiting", () => {
    const r = readQueue("{not json", "also bad")
    expect(r.queue.pending).toEqual([])
    expect(r.problem).toMatch(/damaged/)
    expect(r.problem).toMatch(/kept aside/)
  })
  it("valid JSON of the wrong shape counts as damaged", () => {
    expect(readQueue(JSON.stringify({ hello: 1 }), good).problem).toMatch(/last good copy/)
  })
})
