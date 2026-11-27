import {
  AuthorizePaymentInput, AuthorizePaymentOutput, CancelPaymentInput, CancelPaymentOutput,
  CapturePaymentInput, CapturePaymentOutput, DeletePaymentInput, DeletePaymentOutput,
  GetPaymentStatusInput, GetPaymentStatusOutput, InitiatePaymentInput, InitiatePaymentOutput,
  Logger, ProviderWebhookPayload, RefundPaymentInput, RefundPaymentOutput, RetrievePaymentInput,
  RetrievePaymentOutput, UpdatePaymentInput, UpdatePaymentOutput, WebhookActionResult,
} from "@medusajs/framework/types"
import { AbstractPaymentProvider, MedusaError, PaymentActions, PaymentSessionStatus } from "@medusajs/framework/utils"
import crypto from "crypto"
import { extraPaid } from "../../lib/double-payment"
import { tellOwner, TG } from "../../lib/telegram"
import { timeoutSignal } from "../../lib/http-timeout"

export type SslcommerzOptions = {
  store_id: string
  store_passwd: string
  live?: boolean
  base_url?: string // override for testing
}

const PAID = ["VALID", "VALIDATED"]

/**
 * SSLCommerz (cards, bKash, Nagad, Rocket, net banking) — API v4.
 * Endpoints follow the official `sslcommerz-lts` SDK.
 */
export default class SslcommerzProviderService extends AbstractPaymentProvider<SslcommerzOptions> {
  static identifier = "sslcommerz"
  protected logger_: Logger
  protected options_: SslcommerzOptions

  static validateOptions(options: Record<string, unknown>) {
    if (!options.store_id || !options.store_passwd) {
      throw new MedusaError(MedusaError.Types.INVALID_DATA, "SSLCommerz needs store_id and store_passwd")
    }
  }

  constructor(container: { logger: Logger }, options: SslcommerzOptions) {
    super(container as any, options)
    this.logger_ = container.logger
    this.options_ = options
  }

  get baseUrl() {
    return (this.options_.base_url || `https://${this.options_.live ? "securepay" : "sandbox"}.sslcommerz.com`).replace(/\/$/, "")
  }

  private auth() {
    return `store_id=${encodeURIComponent(this.options_.store_id)}&store_passwd=${encodeURIComponent(this.options_.store_passwd)}&v=1&format=json`
  }

  /** Open a payment page. Called by our /store/payments/sslcommerz route. */
  async createGatewaySession(fields: Record<string, string | number>) {
    const form = new FormData()
    Object.entries({ ...fields, store_id: this.options_.store_id, store_passwd: this.options_.store_passwd }).forEach(
      ([k, v]) => form.append(k, String(v ?? ""))
    )
    const res = await fetch(`${this.baseUrl}/gwprocess/v4/api.php`, { method: "POST", body: form, signal: timeoutSignal() })
    const json: any = await res.json().catch(() => ({}))
    if (json.status !== "SUCCESS" || !json.GatewayPageURL) {
      throw new MedusaError(MedusaError.Types.UNEXPECTED_STATE, `SSLCommerz: ${json.failedreason || "could not start payment"}`)
    }
    return { url: json.GatewayPageURL as string, sessionkey: json.sessionkey as string }
  }

  /** Verify a payment by the val_id SSLCommerz sends back. */
  async validate(valId: string) {
    const res = await fetch(`${this.baseUrl}/validator/api/validationserverAPI.php?val_id=${encodeURIComponent(valId)}&${this.auth()}`, { signal: timeoutSignal() })
    return (await res.json().catch(() => ({}))) as Record<string, any>
  }

  /** Look up all attempts for our transaction id. */
  async queryByTranId(tranId: string) {
    const res = await fetch(`${this.baseUrl}/validator/api/merchantTransIDvalidationAPI.php?tran_id=${encodeURIComponent(tranId)}&${this.auth()}`, { signal: timeoutSignal() })
    const json: any = await res.json().catch(() => ({}))
    return (Array.isArray(json.element) ? json.element : []) as Record<string, any>[]
  }

  /**
   * Two payment pages for one bag can both be paid before either reaches us; SSLCommerz takes the money on its own
   * page, so this cannot be stopped, only caught. Each paid IPN counts the paid attempts and tells the owner about
   * the extra ones, once per attempt, so they can be refunded.
   */
  private reported = new Set<string>()
  private async reportPaidTwice(tranId: string, cartId: string) {
    const extra = extraPaid(await this.queryByTranId(tranId)).filter((a) => !this.reported.has(String(a.val_id)))
    if (!extra.length) return
    extra.forEach((a) => this.reported.add(String(a.val_id)))
    const paid = await this.paidAttempts(tranId)
    this.logger_.warn(`[sslcommerz] ${tranId} paid ${paid.length} times for cart ${cartId}`)
    await tellOwner(TG.doublePayment({ gateway: "SSLCommerz", cart: cartId || tranId, amount: Number(paid[0]?.amount || 0), times: paid.length, refs: paid.map((a) => String(a.bank_tran_id || a.val_id)) }))
  }

  /** Every attempt for this transaction that SSLCommerz says was paid. */
  async paidAttempts(tranId: string) {
    return tranId ? (await this.queryByTranId(tranId)).filter((a) => PAID.includes(String(a.status))) : []
  }

  private async paidAttempt(data: Record<string, unknown>) {
    const tranId = String(data.tran_id || "")
    if (!tranId) return null
    const attempts = await this.queryByTranId(tranId)
    return attempts.find((a) => PAID.includes(String(a.status)) && Number(a.amount) + 0.5 >= Number(data.amount || 0)) || null
  }

  async initiatePayment(input: InitiatePaymentInput): Promise<InitiatePaymentOutput> {
    const tran_id = `kc_${Date.now().toString(36)}_${crypto.randomBytes(4).toString("hex")}`
    return {
      id: tran_id,
      status: PaymentSessionStatus.PENDING,
      data: { ...(input.data || {}), tran_id, amount: Number(input.amount), currency: input.currency_code?.toUpperCase() },
    }
  }

  async updatePayment(input: UpdatePaymentInput): Promise<UpdatePaymentOutput> {
    return { data: { ...(input.data || {}), amount: Number(input.amount) } }
  }

  async authorizePayment(input: AuthorizePaymentInput): Promise<AuthorizePaymentOutput> {
    const paid = await this.paidAttempt(input.data || {})
    if (!paid) return { status: PaymentSessionStatus.PENDING, data: input.data }
    // Money is already taken by the gateway, so we report it as captured
    return {
      status: PaymentSessionStatus.CAPTURED,
      data: { ...input.data, val_id: paid.val_id, bank_tran_id: paid.bank_tran_id, card_type: paid.card_type, paid_status: paid.status },
    }
  }

  async capturePayment(input: CapturePaymentInput): Promise<CapturePaymentOutput> {
    return { data: input.data }
  }

  async refundPayment(input: RefundPaymentInput): Promise<RefundPaymentOutput> {
    const d = input.data || {}
    if (!d.bank_tran_id) throw new MedusaError(MedusaError.Types.INVALID_DATA, "No SSLCommerz bank_tran_id to refund")
    const q = new URLSearchParams({
      bank_tran_id: String(d.bank_tran_id),
      refund_amount: String(Number(input.amount)),
      refund_remarks: "KeenCares refund",
      refe_id: `rf_${Date.now()}`,
    })
    const res = await fetch(`${this.baseUrl}/validator/api/merchantTransIDvalidationAPI.php?${q}&${this.auth()}`, { signal: timeoutSignal() })
    const json: any = await res.json().catch(() => ({}))
    if (json.APIConnect !== "DONE" || !["success", "processing"].includes(String(json.status))) {
      throw new MedusaError(MedusaError.Types.UNEXPECTED_STATE, `SSLCommerz refund failed: ${json.errorReason || json.status || "unknown"}`)
    }
    return { data: { ...d, refund_ref_id: json.refund_ref_id } }
  }

  async cancelPayment(input: CancelPaymentInput): Promise<CancelPaymentOutput> {
    return { data: input.data }
  }

  async deletePayment(input: DeletePaymentInput): Promise<DeletePaymentOutput> {
    return { data: input.data }
  }

  async retrievePayment(input: RetrievePaymentInput): Promise<RetrievePaymentOutput> {
    return { data: { ...input.data, attempts: await this.queryByTranId(String(input.data?.tran_id || "")) } }
  }

  async getPaymentStatus(input: GetPaymentStatusInput): Promise<GetPaymentStatusOutput> {
    const paid = await this.paidAttempt(input.data || {})
    return { status: paid ? PaymentSessionStatus.CAPTURED : PaymentSessionStatus.PENDING, data: input.data }
  }

  /** IPN: SSLCommerz posts here server-to-server. We re-validate before trusting it. */
  async getWebhookActionAndData(payload: ProviderWebhookPayload["payload"]): Promise<WebhookActionResult> {
    const body: Record<string, any> =
      payload.data && Object.keys(payload.data).length
        ? (payload.data as any)
        : Object.fromEntries(new URLSearchParams(String(payload.rawData || "")))
    const sessionId = String(body.value_a || "")
    if (!body.val_id || !sessionId) return { action: PaymentActions.NOT_SUPPORTED }
    const v = await this.validate(String(body.val_id))
    if (PAID.includes(String(v.status)) && v.tran_id === body.tran_id) {
      await this.reportPaidTwice(String(v.tran_id), String(body.value_b || ""))
      return { action: PaymentActions.SUCCESSFUL, data: { session_id: sessionId, amount: Number(v.amount) } }
    }
    if (["FAILED", "CANCELLED"].includes(String(body.status))) {
      return { action: PaymentActions.FAILED, data: { session_id: sessionId, amount: Number(body.amount || 0) } }
    }
    return { action: PaymentActions.NOT_SUPPORTED }
  }
}
