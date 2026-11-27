import { keysLocked, withKeyLock } from "../key-lock"

const tick = (ms = 5) => new Promise((r) => setTimeout(r, ms))

describe("withKeyLock: one piece of work at a time per key", () => {
  it("runs work on the same key one after another, in the order asked", async () => {
    const log: string[] = []
    const job = (n: string, ms: number) => withKeyLock("stock:v1", async () => { log.push(`${n} start`); await tick(ms); log.push(`${n} end`); return n })
    expect(await Promise.all([job("a", 20), job("b", 1), job("c", 1)])).toEqual(["a", "b", "c"])
    expect(log).toEqual(["a start", "a end", "b start", "b end", "c start", "c end"])
  })
  it("does not hold up other keys", async () => {
    const log: string[] = []
    await Promise.all([withKeyLock("k-slow", async () => { await tick(40); log.push("slow") }), withKeyLock("k-quick", async () => { log.push("quick") })])
    expect(log).toEqual(["quick", "slow"])
  })
  it("a failure does not stop the next piece of work and reaches only its own caller", async () => {
    const first = withKeyLock("k-fail", async () => { throw new Error("boom") })
    const second = withKeyLock("k-fail", async () => "ok")
    await expect(first).rejects.toThrow("boom")
    await expect(second).resolves.toBe("ok")
  })
  it("two quick stock changes on one product add up (the read-modify-write case)", async () => {
    // a shelf that is read, changed in memory and written back: without the lock two of these lose one
    let shelf = 10
    const add = (n: number) => withKeyLock("stock:v9", async () => { const read = shelf; await tick(10); shelf = read + n })
    await Promise.all([add(3), add(4), add(-2)])
    expect(shelf).toBe(15)
  })
  it("forgets a key once its work is done", async () => {
    await withKeyLock("k-gone", async () => undefined)
    await tick(2)
    expect(keysLocked()).toBe(0)
  })
})
