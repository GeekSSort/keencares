import { isPrivateKey, PRIVATE_UPLOAD_DIR } from "../private-files"
import { GET } from "../../api/static/[key]/route"
import { accessOf } from "../roles"

jest.mock("../roles", () => ({ accessOf: jest.fn() }))

/** Calls the download route as a login with this access, and returns what it answered. */
async function download(access: "owner" | "cashier" | "removed", key = "private-1-customer-exports.csv") {
  jest.mocked(accessOf).mockResolvedValue(access)
  const out = { status: 200, body: "", headers: {} as Record<string, string> }
  const res = {
    status: (code: number) => ((out.status = code), res),
    json: (b: unknown) => (out.body = JSON.stringify(b)),
    setHeader: (k: string, v: string) => (out.headers[k] = v),
    end: (b: Buffer) => (out.body = b.toString()),
  }
  const getAsBuffer = jest.fn(async (k: string) => Buffer.from(`file ${k}`))
  await GET({ params: { key }, auth_context: { actor_id: "user_1" }, scope: { resolve: () => ({ getAsBuffer }) } } as any, res as any)
  return { ...out, read: getAsBuffer.mock.calls.length }
}

describe("private files", () => {
  it("takes the keys the file provider writes", () => {
    expect(isPrivateKey("private-1795954000000-1795954000000-product-exports.csv")).toBe(true)
    expect(isPrivateKey("private-1795954000000-order-exports.csv")).toBe(true)
  })

  it("refuses everything else, above all a way out of the folder", () => {
    for (const bad of ["", "photo.png", "private-", "private-../.env", "private-a/b.csv", "private-a\\b.csv", "../private-a.csv", "private-..", undefined, 7]) {
      expect(isPrivateKey(bad)).toBe(false)
    }
  })

  it("is not the public folder", () => {
    expect(PRIVATE_UPLOAD_DIR).not.toBe("static")
  })
})

describe("the download route", () => {
  it("gives the owner the file, and tells every cache not to keep it", async () => {
    const got = await download("owner")
    expect(got.status).toBe(200)
    expect(got.body).toBe("file private-1-customer-exports.csv")
    expect(got.headers["Content-Type"]).toContain("text/csv")
    expect(got.headers["Cache-Control"]).toBe("private, no-store")
  })

  it("refuses a cashier and a removed login without reading the file", async () => {
    for (const access of ["cashier", "removed"] as const) {
      const got = await download(access)
      expect(got.status).toBe(403)
      expect(got.read).toBe(0)
    }
  })

  it("reads nothing for an address that is not a private file", async () => {
    const got = await download("owner", "../.env")
    expect(got.status).toBe(404)
    expect(got.read).toBe(0)
  })
})
