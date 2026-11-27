import { AbstractNotificationProviderService, MedusaError } from "@medusajs/framework/utils"
import { Logger, ProviderSendNotificationDTO, ProviderSendNotificationResultsDTO } from "@medusajs/framework/types"
import { normalizeBdPhone, toIntlBd } from "../../lib/phone"
import { timeoutSignal } from "../../lib/http-timeout"

export type SmsGateway = "bulksmsbd" | "alpha"
type Options = {
  provider?: SmsGateway
  api_key?: string
  sender_id?: string
  base_url?: string
}

/** The HTTP call for one SMS, built per gateway. Pure, so it is unit-tested. */
export function buildSms(provider: SmsGateway, o: Options, phone: string, text: string): { url: string; body: URLSearchParams } {
  const number = toIntlBd(phone) // 8801XXXXXXXXX, accepted by both gateways
  if (provider === "alpha") {
    // Alpha SMS (sms.net.bd / sms.bd): POST api_key, msg, to, optional sender_id
    const base = (o.base_url || "https://api.sms.net.bd").replace(/\/$/, "")
    const body = new URLSearchParams({ api_key: o.api_key || "", msg: text, to: number })
    if (o.sender_id) body.set("sender_id", o.sender_id)
    return { url: `${base}/sendsms`, body }
  }
  // BulkSMSBD (default): POST api_key, senderid, number, message, type
  const base = (o.base_url || "https://bulksmsbd.net").replace(/\/$/, "")
  const body = new URLSearchParams({ api_key: o.api_key || "", senderid: o.sender_id || "", number, message: text, type: "text" })
  return { url: `${base}/api/smsapi`, body }
}

/** Reads a gateway's reply into a result or an error message. Pure, so it is unit-tested. */
export function parseSms(provider: SmsGateway, json: any, httpStatus: number): { ok: boolean; id?: string; error?: string } {
  if (provider === "alpha") {
    // success is error:0; anything else carries an error code (417 = no balance, 413 = bad sender id, 416 = no valid number, ...)
    if (Number(json?.error) === 0) return { ok: true, id: String(json?.data?.request_id ?? "sent") }
    return { ok: false, error: `${json?.msg || "SMS failed"} (${json?.error ?? httpStatus})` }
  }
  if (Number(json?.response_code) === 202) return { ok: true, id: String(json?.message_id ?? json.response_code) }
  return { ok: false, error: `${json?.error_message || json?.success_message || "SMS failed"} (${json?.response_code ?? httpStatus})` }
}

/**
 * SMS through a Bangladeshi gateway. Two are supported, chosen by SMS_PROVIDER:
 *   - "bulksmsbd" (default) — https://bulksmsbd.net
 *   - "alpha"              — Alpha SMS, https://api.sms.net.bd (sms.net.bd / sms.bd)
 * Without an API key it only logs the message, so everything works in development.
 * Callers pass the finished text in `data.text` (see SMS in src/lib/bd.ts).
 */
class SmsProviderService extends AbstractNotificationProviderService {
  static identifier = "sms"
  protected logger_: Logger
  protected options_: Options
  protected gateway_: SmsGateway

  constructor({ logger }: { logger: Logger }, options: Options) {
    super()
    this.logger_ = logger
    this.options_ = options
    this.gateway_ = options.provider === "alpha" ? "alpha" : "bulksmsbd"
  }

  async send(n: ProviderSendNotificationDTO): Promise<ProviderSendNotificationResultsDTO> {
    const phone = normalizeBdPhone(n.to)
    const text = String((n.data as any)?.text ?? n.content?.text ?? "")
    if (!phone) throw new MedusaError(MedusaError.Types.INVALID_DATA, `Not a Bangladeshi mobile number: ${n.to}`)
    if (!text) throw new MedusaError(MedusaError.Types.INVALID_DATA, "SMS text is empty")

    if (!this.options_.api_key) {
      this.logger_.info(`[sms:dev] to ${phone}: ${text}`)
      return { id: `dev-${Date.now()}` }
    }

    const { url, body } = buildSms(this.gateway_, this.options_, phone, text)
    const res = await fetch(url, { method: "POST", headers: { "content-type": "application/x-www-form-urlencoded" }, body, signal: timeoutSignal() })
    const json: any = await res.json().catch(() => ({}))
    const out = parseSms(this.gateway_, json, res.status)
    if (!out.ok) throw new MedusaError(MedusaError.Types.UNEXPECTED_STATE, `SMS failed (${this.gateway_}): ${out.error}`)
    return { id: out.id! }
  }
}

export default SmsProviderService
