import { runHealth } from "../health"

const ok = async () => "fine"
const down = async () => { throw new Error("connection refused") }
const hang = () => new Promise<never>(() => undefined)

describe("runHealth", () => {
  it("is ok when every check answers", async () => {
    expect(await runHealth({ database: ok, redis: ok })).toEqual({ ok: true, checks: { database: "ok", redis: "ok" } })
  })
  it("names the one that is down and is not ok", async () => {
    expect(await runHealth({ database: ok, redis: down })).toEqual({ ok: false, checks: { database: "ok", redis: "down" } })
  })
  it("a dependency that hangs is 'slow' after the limit, and does not hang the answer", async () => {
    const started = Date.now()
    const r = await runHealth({ database: hang, redis: ok }, 100)
    expect(r).toEqual({ ok: false, checks: { database: "slow", redis: "ok" } })
    expect(Date.now() - started).toBeLessThan(2_000)
  })
  it("checks run together, not one after another", async () => {
    const wait = (ms: number) => () => new Promise((r) => setTimeout(r, ms))
    const started = Date.now()
    await runHealth({ a: wait(150), b: wait(150), c: wait(150) }, 1_000)
    expect(Date.now() - started).toBeLessThan(400)
  })
  it("with no checks it is ok", async () => {
    expect(await runHealth({})).toEqual({ ok: true, checks: {} })
  })
})
