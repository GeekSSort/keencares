import { AbstractNotificationProviderService, MedusaError } from "@medusajs/framework/utils"
import { Logger, ProviderSendNotificationDTO, ProviderSendNotificationResultsDTO } from "@medusajs/framework/types"
import { normalizeBdPhone, toIntlBd } from "../../lib/bd"

type Options = {
  api_key?: string
  sender_id?: string
  base_url?: string
}

/**
 * SMS through BulkSMSBD (https://bulksmsbd.net). Without an API key it only logs
 * the message, so everything works in development.
 * Callers pass the finished text in `data.text` (see SMS in src/lib/bd.ts).
 */
class SmsProviderService extends AbstractNotificationProviderService {
  static identifier = "sms"
  protected logger_: Logger
  protected options_: Options

  constructor({ logger }: { logger: Logger }, options: Options) {
    super()
    this.logger_ = logger
    this.options_ = options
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

    const base = (this.options_.base_url || "https://bulksmsbd.net").replace(/\/$/, "")
    const body = new URLSearchParams({
      api_key: this.options_.api_key,
      senderid: this.options_.sender_id || "",
      number: toIntlBd(phone),
      message: text,
      type: "text",
    })
    const res = await fetch(`${base}/api/smsapi`, {
      method: "POST",
      headers: { "content-type": "application/x-www-form-urlencoded" },
      body,
    })
    const json: any = await res.json().catch(() => ({}))
    // 202 = submitted; anything else is an error code from BulkSMSBD
    if (Number(json.response_code) !== 202) {
      throw new MedusaError(
        MedusaError.Types.UNEXPECTED_STATE,
        `SMS failed (${json.response_code ?? res.status}): ${json.error_message || json.success_message || "unknown"}`
      )
    }
    return { id: String(json.message_id ?? json.response_code) }
  }
}

export default SmsProviderService
