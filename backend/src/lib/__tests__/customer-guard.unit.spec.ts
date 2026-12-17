import { blockIdentityEdits, MAX_PASSWORD, MIN_PASSWORD, passwordProblem, requirePassword, scrubSignupBody, unverifiedSignupPhone } from "../customer-guard"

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

describe("sign-up: the phone typed there is not verified, so it is never customer.phone", () => {
  it("moves the number to metadata.kc_phone_unverified", () => {
    expect(scrubSignupBody({ email: "a@b.com", first_name: "A", phone: " 01712345678 " })).toEqual({ email: "a@b.com", first_name: "A", metadata: { kc_phone_unverified: "01712345678" } })
  })
  it("keeps other metadata and leaves a body with no phone alone", () => {
    expect(scrubSignupBody({ phone: "01712345678", metadata: { x: 1 } })).toEqual({ metadata: { x: 1, kc_phone_unverified: "01712345678" } })
    const plain = { email: "a@b.com", first_name: "A" }
    expect(scrubSignupBody(plain)).toBe(plain)
    expect(scrubSignupBody(undefined)).toBeUndefined()
  })
  it("an empty or non-text phone is dropped and nothing is claimed", () => {
    expect(scrubSignupBody({ phone: "", email: "a@b.com" })).toEqual({ email: "a@b.com", metadata: {} })
    expect(scrubSignupBody({ phone: 12345, email: "a@b.com" })).toEqual({ email: "a@b.com", metadata: {} })
  })
  it("the middleware scrubs the body and the validated body and continues", () => {
    const req: any = { body: { phone: "01712345678" }, validatedBody: { phone: "01712345678" } }
    let nexted = false
    unverifiedSignupPhone(req, {} as any, () => { nexted = true })
    expect(nexted).toBe(true)
    expect(req.body.phone).toBeUndefined()
    expect(req.validatedBody.phone).toBeUndefined()
    expect(req.validatedBody.metadata.kc_phone_unverified).toBe("01712345678")
  })
})

describe("requirePassword on /auth/customer/emailpass/register", () => {
  const send = (body: any) => {
    let status = 0
    let message = ""
    const res: any = { status: (c: number) => { status = c; return res }, json: (b: any) => { message = b.message; return res } }
    let nexted = false
    requirePassword({ body } as any, res, (() => { nexted = true }) as any)
    return { status, nexted, message }
  }

  it("refuses what the form refuses: empty, missing, too short, not a string", () => {
    for (const password of ["", "a", "12345", undefined, null, 123456, ["123456"]]) {
      expect(send({ email: "a@b.com", password })).toEqual({ status: 400, nexted: false, message: `Password must be at least ${MIN_PASSWORD} characters` })
    }
    expect(send(undefined).status).toBe(400)
  })
  it("takes a password of the shop's length, the same rule as the phone sign-up", () => {
    expect(MIN_PASSWORD).toBe(6)
    expect(send({ email: "a@b.com", password: "123456" })).toEqual({ status: 0, nexted: true, message: "" })
    expect(send({ email: "a@b.com", password: "a long passphrase with spaces" }).nexted).toBe(true)
  })
  it("refuses a huge password before it is hashed", () => {
    expect(passwordProblem("x".repeat(MAX_PASSWORD))).toBeNull()
    expect(passwordProblem("x".repeat(MAX_PASSWORD + 1))).toBe(`Password must be at most ${MAX_PASSWORD} characters`)
  })
})
