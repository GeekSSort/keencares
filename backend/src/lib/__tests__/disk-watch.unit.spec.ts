import { diskShouldAlert, freeFraction } from "../disk-watch"
import { TG } from "../telegram"
import { windowCap } from "../rate-limit"

const GB = 1e9
const H = 3_600_000

describe("diskShouldAlert", () => {
  it("is quiet while 15% or more is free", () => {
    expect(diskShouldAlert({ totalBytes: 100 * GB, freeBytes: 15 * GB }, null, 0)).toBe(false)
    expect(diskShouldAlert({ totalBytes: 100 * GB, freeBytes: 80 * GB }, null, 0)).toBe(false)
  })
  it("speaks when less than 15% is free, then at most every 6 hours", () => {
    const low = { totalBytes: 100 * GB, freeBytes: 10 * GB }
    expect(diskShouldAlert(low, null, 0)).toBe(true)
    expect(diskShouldAlert(low, 0, 5 * H)).toBe(false)
    expect(diskShouldAlert(low, 0, 6 * H)).toBe(true)
  })
  it("an unknown size is never an alarm", () => {
    expect(freeFraction({ totalBytes: 0, freeBytes: 0 })).toBe(1)
    expect(diskShouldAlert({ totalBytes: 0, freeBytes: 0 }, null, 0)).toBe(false)
  })
  it("the text says how much is free", () => {
    expect(TG.diskLow({ freeGb: 6.5, totalGb: 100 })).toContain("6.5 GB")
  })
})

describe("windowCap: a cap per address per window on something that writes to disk", () => {
  const req = (ip: string) => ({ headers: {}, socket: { remoteAddress: ip } }) as any
  const run = (cap: ReturnType<typeof windowCap>, ip: string) => {
    let status = 0, nexted = false
    cap(req(ip), { status: (c: number) => { status = c; return { json: () => undefined } } }, () => { nexted = true })
    return { status, nexted }
  }
  it("lets the first few through and refuses the rest with 429, per address", () => {
    const cap = windowCap(2, 60_000)
    expect(run(cap, "203.0.113.9").nexted).toBe(true)
    expect(run(cap, "203.0.113.9").nexted).toBe(true)
    expect(run(cap, "203.0.113.9")).toEqual({ status: 429, nexted: false })
    expect(run(cap, "203.0.113.10").nexted).toBe(true) // another address has its own allowance
  })
})
