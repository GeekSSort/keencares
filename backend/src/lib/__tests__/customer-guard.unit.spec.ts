import { blockIdentityEdits } from "../customer-guard"

const run = (body: any) => {
  let status = 0
  const res: any = { status: (c: number) => { status = c; return res }, json: () => res }
  let nexted = false
  blockIdentityEdits({ body } as any, res, (() => { nexted = true }) as any)
  return { status, nexted }
}

describe("blockIdentityEdits on /store/customers/me", () => {
  it("refuses a phone change (loyalty and account lookup key on it)", () => {
    expect(run({ phone: "01700000111" })).toEqual({ status: 400, nexted: false })
  })
  it("refuses an e-mail change (it is the <phone>@phone.invalid lookup key)", () => {
    expect(run({ email: "01700000111@phone.invalid" })).toEqual({ status: 400, nexted: false })
    expect(run({ first_name: "A", email: "x@y.com" }).status).toBe(400)
  })
  it("allows a normal profile change", () => {
    expect(run({ first_name: "Nusrat", last_name: "Jahan" })).toEqual({ status: 0, nexted: true })
    expect(run({})).toEqual({ status: 0, nexted: true })
    expect(run(undefined)).toEqual({ status: 0, nexted: true })
  })
})
