import { safeEqual } from "../safe-equal"

describe("safeEqual", () => {
  it("is true only for an exact match", () => {
    expect(safeEqual("s3cret-token", "s3cret-token")).toBe(true)
    expect(safeEqual("s3cret-token", "s3cret-toke")).toBe(false)
    expect(safeEqual("s3cret-token", "S3cret-token")).toBe(false)
    expect(safeEqual("s3cret-token", "")).toBe(false)
  })

  it("does not throw on different lengths", () => {
    expect(safeEqual("a", "abcdef")).toBe(false)
    expect(safeEqual("", "")).toBe(true)
  })
})
