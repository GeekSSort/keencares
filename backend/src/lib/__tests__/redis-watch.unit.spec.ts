import { parseRedisMemory, redisFill, shouldAlert } from "../redis-watch"
import { TG } from "../telegram"

const info = (used: number, max: number) => `# Memory\r\nused_memory:${used}\r\nused_memory_human:1M\r\nmaxmemory:${max}\r\nmaxmemory_human:128.00M\r\n`
const MB = 1048576

describe("Redis memory watch", () => {
  it("reads the used memory and the cap from INFO", () => {
    expect(parseRedisMemory(info(30 * MB, 128 * MB))).toEqual({ used: 30 * MB, max: 128 * MB })
  })
  it("has nothing to say when there is no cap or the text is not INFO", () => {
    expect(parseRedisMemory(info(30 * MB, 0))).toBeNull()
    expect(parseRedisMemory("hello")).toBeNull()
  })
  it("says how full it is, never over 100%", () => {
    expect(redisFill({ used: 64 * MB, max: 128 * MB })).toBe(0.5)
    expect(redisFill({ used: 200 * MB, max: 128 * MB })).toBe(1)
  })
  it("alerts from 70%, not below", () => {
    expect(shouldAlert({ used: 89 * MB, max: 128 * MB }, null, 1000)).toBe(false) // 69.5%
    expect(shouldAlert({ used: 90 * MB, max: 128 * MB }, null, 1000)).toBe(true) // 70.3%
  })
  it("tells the owner once, then stays quiet for six hours", () => {
    const m = { used: 100 * MB, max: 128 * MB }
    expect(shouldAlert(m, 0, 5 * 3600 * 1000)).toBe(false)
    expect(shouldAlert(m, 0, 6 * 3600 * 1000)).toBe(true)
  })
  it("the message says how much and what to do", () => {
    const t = TG.redisFull({ usedMb: 100, maxMb: 128 }).replace(/<[^>]+>/g, "")
    expect(t).toContain("Redis is filling up")
    expect(t).toContain("100 MB of 128 MB used (78%)")
    expect(t).toContain("--maxmemory")
  })
})
