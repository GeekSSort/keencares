import { apply, describe as view, effective, open, seal } from "../courier-settings"

const env = (vars: Record<string, string>) => (k: string) => vars[k]
const SERVER = env({ STEADFAST_API_KEY: "env-key", STEADFAST_SECRET_KEY: "env-secret", STEADFAST_BASE_URL: "http://env" })

describe("courier settings", () => {
  it("uses .env when nothing is saved, so a server set up the old way keeps working", () => {
    const e = effective({}, SERVER)
    expect(e.steadfast).toEqual({ on: true, values: { api_key: "env-key", secret_key: "env-secret", webhook_token: "", base_url: "http://env" } })
    expect(e.pathao.on).toBe(false)
  })

  it("a saved value wins, a blank one falls back to .env, and off switches a courier with keys off", () => {
    const saved = { steadfast: { on: false, api_key: seal("db-key"), base_url: "" } }
    const e = effective(saved, SERVER)
    expect(e.steadfast.values.api_key).toBe("db-key")
    expect(e.steadfast.values.base_url).toBe("http://env")
    expect(e.steadfast.on).toBe(false)
  })

  it("secrets are stored sealed, and one that cannot be opened counts as not saved", () => {
    const s = seal("abc")
    expect(s).not.toContain("abc")
    expect(open(s)).toBe("abc")
    expect(open("enc:garbage")).toBe("")
    expect(effective({ steadfast: { api_key: "enc:garbage" } }, SERVER).steadfast.values.api_key).toBe("env-key")
  })

  it("the page sees where each field comes from, and never a secret's value", () => {
    const saved = { pathao: { on: true, client_id: seal("cid"), username: "shop@x.com" } }
    const v = view(saved, env({ PATHAO_STORE_ID: "77" }))
    expect(v.pathao.fields.client_id).toEqual({ secret: true, source: "saved" })
    expect(v.pathao.fields.username).toEqual({ secret: false, source: "saved", value: "shop@x.com", env_value: "" })
    expect(v.pathao.fields.store_id).toEqual({ secret: false, source: "env", value: "", env_value: "77" })
    expect(v.pathao.fields.password.source).toBe("none")
    expect(JSON.stringify(v)).not.toContain("cid")
  })

  it("saving: a blank secret keeps the old one, a typed one replaces it, clear goes back to .env", () => {
    let r = apply({}, { courier: "steadfast", on: true, values: { api_key: "k1", secret_key: "" } }, SERVER)
    expect(r.changed).toEqual(["api_key"])
    expect(effective(r.saved, SERVER).steadfast.values.api_key).toBe("k1")
    r = apply(r.saved, { courier: "steadfast", on: false, values: { api_key: "" } }, SERVER)
    expect(r.changed).toEqual(["switched off"])
    expect(effective(r.saved, SERVER).steadfast.values.api_key).toBe("k1")
    r = apply(r.saved, { courier: "steadfast", on: false, clear: true }, SERVER)
    expect(r.saved).toEqual({})
    expect(effective(r.saved, SERVER).steadfast).toMatchObject({ on: true, values: { api_key: "env-key" } })
  })

  it("CarryBee: three sealed keys, a Store ID and sandbox choice in the clear, off without a client id", () => {
    const r = apply({}, { courier: "carrybee", on: true, values: { client_id: "cb-id", client_secret: "cb-secret", client_context: "cb-context", store_id: "st1", sandbox: "true", webhook_secret: "hook", webhook_reply: "theirs" } }, env({}))
    expect(JSON.stringify(r.saved)).not.toContain("cb-secret")
    expect(effective(r.saved, env({})).carrybee).toEqual({ on: true, values: { client_id: "cb-id", client_secret: "cb-secret", client_context: "cb-context", store_id: "st1", sandbox: "true", webhook_secret: "hook", webhook_reply: "theirs", base_url: "" } })
    const v = view(r.saved, env({}))
    for (const k of ["client_id", "client_secret", "client_context", "webhook_secret", "webhook_reply"]) expect(v.carrybee.fields[k]).toEqual({ secret: true, source: "saved" })
    expect(JSON.stringify(r.saved)).not.toContain("theirs")
    expect(v.carrybee.fields.sandbox).toMatchObject({ secret: false, value: "true" })
    expect(effective({}, env({})).carrybee.on).toBe(false)
  })
})
