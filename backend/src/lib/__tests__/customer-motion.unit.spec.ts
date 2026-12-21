import { readFileSync } from "fs"
import { join } from "path"
import { AMBIENT_HTML, MOTION_CSS, confettiHtml, rollNumber } from "../../admin/lib/customer-motion"

// The offline till (desktop/till.html) animates its customer screen from its own copy: a change to one must reach the other.
describe("customer screen motion", () => {
  const till = readFileSync(join(__dirname, "../../../../desktop/till.html"), "utf8")

  it("the offline till carries the same motion, lights and confetti", () => {
    expect(till).toContain(MOTION_CSS)
    expect(till).toContain(AMBIENT_HTML)
    expect(till).toContain(confettiHtml())
  })

  it("can be pasted into a template literal (no backticks, no ${)", () => {
    expect(MOTION_CSS + AMBIENT_HTML + confettiHtml()).not.toMatch(/`|\$\{/)
  })

  it("stops for people who ask for less motion", () => {
    expect(MOTION_CSS).toContain("prefers-reduced-motion:reduce")
  })

  it("confetti is the same every time", () => {
    expect(confettiHtml()).toBe(confettiHtml())
    expect(confettiHtml(10).match(/<i /g)).toHaveLength(10)
  })

  it("the total rolls to the exact amount, and jumps when motion is off", () => {
    let frame: (t: number) => void = () => {}
    let now = 0
    const win = { performance: { now: () => now }, requestAnimationFrame: (f: (t: number) => void) => { frame = f; return 1 }, matchMedia: () => ({ matches: false }) } as unknown as Window
    const seen: number[] = []
    rollNumber(win, 100, 250.5, (v) => seen.push(v), 500)
    for (now = 100; now <= 600; now += 100) frame(now)
    expect(seen[seen.length - 1]).toBe(250.5)
    expect(seen.every((v, i) => i === 0 || v >= seen[i - 1])).toBe(true)
    const quiet: number[] = []
    rollNumber({ ...win, matchMedia: () => ({ matches: true }) } as unknown as Window, 1, 9, (v) => quiet.push(v))
    expect(quiet).toEqual([9])
  })

  it("the change waits for its card before it counts up", () => {
    let frame: (t: number) => void = () => {}
    let now = 0
    const win = { performance: { now: () => now }, requestAnimationFrame: (f: (t: number) => void) => { frame = f; return 1 }, matchMedia: () => ({ matches: false }) } as unknown as Window
    const seen: number[] = []
    rollNumber(win, 0, 500, (v) => seen.push(v), 500, 600)
    for (now = 100; now <= 600; now += 100) frame(now)
    expect(seen.every((v) => v === 0)).toBe(true)
    for (; now <= 1200; now += 100) frame(now)
    expect(seen[seen.length - 1]).toBe(500)
  })
})
