import { fitRect, pickBackground, SQUARE } from "../photo-fit"

describe("fitRect", () => {
  it("centres a landscape photo, as large as fits inside the margin, never stretched", () => {
    const r = fitRect(2000, 1000)
    expect(r.w).toBe(1104) // 1200 minus 4% on each side
    expect(r.h).toBe(552)
    expect(r.x).toBe(48)
    expect(r.y).toBe(324)
    expect(r.w / r.h).toBeCloseTo(2, 2)
  })
  it("fits a portrait photo by its height", () => {
    const r = fitRect(600, 1800)
    expect(r.h).toBe(1104)
    expect(r.w).toBe(368)
    expect(r.x).toBe(416)
  })
  it("enlarges a small photo at most twice", () => {
    const r = fitRect(200, 200)
    expect(r.w).toBe(400)
    expect(r.h).toBe(400)
    expect(r.x).toBe(400)
  })
  it("always lands inside the square", () => {
    for (const [w, h] of [[1, 1], [5000, 40], [40, 5000], [1200, 1200], [3024, 4032]]) {
      const r = fitRect(w, h)
      expect(r.x).toBeGreaterThanOrEqual(0)
      expect(r.y).toBeGreaterThanOrEqual(0)
      expect(r.x + r.w).toBeLessThanOrEqual(SQUARE)
      expect(r.y + r.h).toBeLessThanOrEqual(SQUARE)
    }
  })
})

describe("pickBackground", () => {
  const white: [number, number, number] = [255, 255, 255]
  it("is pure white when the corners are near white (shop-bought photos are never exactly white)", () => {
    expect(pickBackground([[250, 250, 250], [252, 251, 250], [248, 249, 250], [253, 253, 252]])).toEqual(white)
  })
  it("takes the colour of an even backdrop so there is no frame", () => {
    expect(pickBackground([[200, 210, 220], [202, 208, 222], [198, 212, 218], [200, 210, 220]])).toEqual([200, 210, 220])
  })
  it("is white when the corners differ (a busy or lit background)", () => {
    expect(pickBackground([[20, 20, 20], [200, 200, 200], [90, 10, 10], [255, 255, 255]])).toEqual(white)
  })
  it("is white for anything but four corners", () => {
    expect(pickBackground([])).toEqual(white)
    expect(pickBackground([[1, 1, 1]])).toEqual(white)
  })
})
