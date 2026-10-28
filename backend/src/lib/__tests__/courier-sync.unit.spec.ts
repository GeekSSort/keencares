import { pageAll } from "../courier-sync"

const rows = (n: number) => Array.from({ length: n }, (_, i) => i)
const source = (all: number[]) => async (skip: number, take: number) => all.slice(skip, skip + take)

describe("pageAll", () => {
  it("reads past the first page (the old single read stopped at 1,000 orders)", async () => {
    expect(await pageAll(source(rows(2345)), 500)).toEqual(rows(2345))
  })
  it("stops on a short page and handles exact multiples and nothing at all", async () => {
    expect((await pageAll(source(rows(1000)), 500)).length).toBe(1000)
    expect(await pageAll(source([]), 500)).toEqual([])
  })
})
