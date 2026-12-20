import { alphaFor, backdropOf, CARD_H, CARD_W, cutBackdrop, fitCard, trimBox } from "../card-picture"

/** a w x h picture filled with one opaque colour */
const plain = (w: number, h: number, [r, g, b]: number[]) => {
  const d = new Uint8ClampedArray(w * h * 4)
  for (let i = 0; i < w * h; i++) d.set([r, g, b, 255], i * 4)
  return d
}
const paint = (d: Uint8ClampedArray, w: number, x: number, y: number, rgb: number[]) => d.set([...rgb, 255], (y * w + x) * 4)
const alpha = (d: Uint8ClampedArray, w: number, x: number, y: number) => d[(y * w + x) * 4 + 3]

describe("backdropOf", () => {
  it("reads one even colour from four alike corners", () => {
    expect(backdropOf([[255, 255, 255, 255], [250, 252, 255, 255], [255, 249, 251, 255], [253, 255, 250, 255]])).toEqual([253, 253, 253])
    expect(backdropOf([[30, 120, 200, 255], [32, 118, 205, 255], [28, 121, 199, 255], [30, 120, 200, 255]])).toEqual([30, 120, 201])
  })
  it("leaves a picture alone when its corners differ", () => {
    expect(backdropOf([[255, 255, 255, 255], [255, 255, 255, 255], [255, 255, 255, 255], [120, 60, 30, 255]])).toBeNull()
  })
  it("leaves a picture that is already see-through alone", () => {
    expect(backdropOf([[0, 0, 0, 0], [0, 0, 0, 0], [0, 0, 0, 0], [0, 0, 0, 0]])).toBeNull()
    expect(backdropOf([[255, 255, 255, 255], [255, 255, 255, 255], [255, 255, 255, 120], [255, 255, 255, 255]])).toBeNull()
  })
})

describe("alphaFor", () => {
  it("makes the backdrop gone, an edge partly see-through and the product kept", () => {
    expect(alphaFor(0)).toBe(0)
    expect(alphaFor(16)).toBe(0)
    expect(alphaFor(32)).toBeGreaterThan(0)
    expect(alphaFor(32)).toBeLessThan(255)
    expect(alphaFor(48)).toBe(255)
    expect(alphaFor(200)).toBe(255)
  })
})

describe("cutBackdrop", () => {
  it("cuts the white around a product and keeps the product", () => {
    const w = 10, h = 10
    const d = plain(w, h, [255, 255, 255])
    for (let y = 3; y < 7; y++) for (let x = 3; x < 7; x++) paint(d, w, x, y, [200, 40, 40])
    expect(cutBackdrop(d, w, h, [255, 255, 255])).toBe(100 - 16)
    expect(alpha(d, w, 0, 0)).toBe(0)
    expect(alpha(d, w, 9, 9)).toBe(0)
    expect(alpha(d, w, 4, 4)).toBe(255)
  })
  it("keeps white enclosed by the product (a label), because the cut starts at the edges", () => {
    const w = 9, h = 9
    const d = plain(w, h, [255, 255, 255])
    for (let y = 2; y < 7; y++) for (let x = 2; x < 7; x++) paint(d, w, x, y, [20, 20, 120])
    paint(d, w, 4, 4, [255, 255, 255]) // a white spot in the middle of a dark product
    cutBackdrop(d, w, h, [255, 255, 255])
    expect(alpha(d, w, 4, 4)).toBe(255)
    expect(alpha(d, w, 0, 4)).toBe(0)
  })
  it("softens the edge instead of cutting it hard, and does not spread past it", () => {
    const w = 5, h = 1
    const d = plain(w, h, [255, 255, 255])
    paint(d, w, 2, 0, [223, 223, 223]) // 32 away from white: an anti-aliased outline
    paint(d, w, 3, 0, [10, 10, 10])
    paint(d, w, 4, 0, [10, 10, 10])
    cutBackdrop(d, w, h, [255, 255, 255])
    expect(alpha(d, w, 0, 0)).toBe(0)
    expect(alpha(d, w, 2, 0)).toBeGreaterThan(0)
    expect(alpha(d, w, 2, 0)).toBeLessThan(255)
    expect(alpha(d, w, 3, 0)).toBe(255)
  })
  it("changes nothing in a picture with no backdrop at its edges", () => {
    const d = plain(4, 4, [10, 120, 10])
    expect(cutBackdrop(d, 4, 4, [255, 255, 255])).toBe(0)
  })
})

describe("trimBox", () => {
  it("finds the part that can be seen", () => {
    const w = 8, h = 6
    const d = new Uint8ClampedArray(w * h * 4) // all see-through
    paint(d, w, 2, 1, [1, 1, 1])
    paint(d, w, 5, 4, [1, 1, 1])
    expect(trimBox(d, w, h)).toEqual({ x: 2, y: 1, w: 4, h: 4 })
  })
  it("says so when nothing is left", () => {
    expect(trimBox(new Uint8ClampedArray(4 * 4 * 4), 4, 4)).toBeNull()
  })
})

describe("fitCard", () => {
  it("fits a wide picture by its width and a tall one by its height, never stretched", () => {
    expect(fitCard(1000, 500)).toEqual({ w: CARD_W, h: 220 })
    expect(fitCard(500, 1000)).toEqual({ w: 200, h: CARD_H })
  })
  it("enlarges a small picture at most twice", () => {
    expect(fitCard(100, 80)).toEqual({ w: 200, h: 160 })
  })
  it("always fits inside the card's picture box", () => {
    for (const [w, h] of [[1, 1], [5000, 40], [40, 5000], [440, 400], [3024, 4032]]) {
      const r = fitCard(w, h)
      expect(r.w).toBeLessThanOrEqual(CARD_W)
      expect(r.h).toBeLessThanOrEqual(CARD_H)
    }
  })
})

describe("the board's card colours", () => {
  it("are the storefront's, in the same order", () => {
    const fs = require("fs") as typeof import("fs")
    const path = require("path") as typeof import("path")
    const tones = (file: string) => {
      const m = fs.readFileSync(file, "utf8").match(/CARD_TONES = \[([^\]]*)\]/)
      return m ? m[1].match(/#[0-9A-Fa-f]{6}/g) : null
    }
    const shop = tones(path.join(__dirname, "../../../../../storefront/src/lib/util/category-theme.ts"))
    const admin = tones(path.join(__dirname, "../../components/category-card-board.tsx"))
    expect(shop).not.toBeNull()
    expect(admin).toEqual(shop)
  })
})
