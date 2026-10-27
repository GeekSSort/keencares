import { buildSms, parseSms } from "../../modules/sms/service"

const opts = { api_key: "KEY", sender_id: "KeenCares", base_url: "" }

describe("SMS gateways", () => {
  describe("BulkSMSBD (default)", () => {
    it("posts number + message to /api/smsapi", () => {
      const { url, body } = buildSms("bulksmsbd", opts, "01712345678", "hi")
      expect(url).toBe("https://bulksmsbd.net/api/smsapi")
      expect(body.get("number")).toBe("8801712345678")
      expect(body.get("message")).toBe("hi")
      expect(body.get("senderid")).toBe("KeenCares")
    })
    it("treats response_code 202 as sent, anything else as an error", () => {
      expect(parseSms("bulksmsbd", { response_code: 202, message_id: "m1" }, 200)).toEqual({ ok: true, id: "m1" })
      expect(parseSms("bulksmsbd", { response_code: 1007, error_message: "balance" }, 200)).toMatchObject({ ok: false })
    })
  })

  describe("Alpha SMS (sms.net.bd)", () => {
    it("posts msg + to to /sendsms", () => {
      const { url, body } = buildSms("alpha", opts, "01712345678", "hi")
      expect(url).toBe("https://api.sms.net.bd/sendsms")
      expect(body.get("to")).toBe("8801712345678")
      expect(body.get("msg")).toBe("hi")
      expect(body.get("sender_id")).toBe("KeenCares")
    })
    it("omits sender_id when none is approved", () => {
      expect(buildSms("alpha", { api_key: "K" }, "01712345678", "hi").body.has("sender_id")).toBe(false)
    })
    it("treats error:0 as sent, non-zero as an error with its code", () => {
      expect(parseSms("alpha", { error: 0, data: { request_id: 55 } }, 200)).toEqual({ ok: true, id: "55" })
      expect(parseSms("alpha", { error: 417, msg: "Insufficient balance" }, 200)).toEqual({ ok: false, error: "Insufficient balance (417)" })
    })
    it("honours a custom base url", () => {
      expect(buildSms("alpha", { base_url: "http://localhost:4010/alpha" }, "01712345678", "x").url).toBe("http://localhost:4010/alpha/sendsms")
    })
  })
})
