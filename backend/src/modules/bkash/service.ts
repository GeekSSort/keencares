import {
  AuthorizePaymentInput, AuthorizePaymentOutput, CancelPaymentInput, CancelPaymentOutput,
  CapturePaymentInput, CapturePaymentOutput, DeletePaymentInput, DeletePaymentOutput,
  GetPaymentStatusInput, GetPaymentStatusOutput, InitiatePaymentInput, InitiatePaymentOutput,
  Logger, RefundPaymentInput, RefundPaymentOutput, RetrievePaymentInput, RetrievePaymentOutput,
  UpdatePaymentInput, UpdatePaymentOutput,
} from "@medusajs/framework/types"
import { AbstractPaymentProvider, MedusaError, PaymentSessionStatus } from "@medusajs/framework/utils"
import { timeoutSignal } from "../../lib/http-timeout"

export type BkashOptions = {
  app_key: string
  app_secret: string
  username: string
  password: string
  live?: boolean
  base_url?: string // override for testing
}

/**
 * bKash Tokenized Checkout (PGW v1.2.0-beta).
 * grant token -> create payment -> customer approves on bKash -> execute -> verify.
 */
export default class BkashProviderService extends AbstractPaymentProvider<BkashOptions> {
  static identifier = "bkash"
  protected logger_: Logger
  protected options_: BkashOptions
  private token_: { value: string; expires: number } | null = null

  static validateOptions(o: Record<string, unknown>) {
    for (const k of ["app_key", "app_secret", "username", "password"]) {
      if (!o[k]) throw new MedusaError(MedusaError.Types.INVALID_DATA, `bKash needs ${k}`)
    }
  }

  constructor(container: { logger: Logger }, options: BkashOptions) {
    super(container as any, options)
    this.logger_ = container.logger
    this.options_ = options
  }

  get baseUrl() {
    return (
      this.options_.base_url ||
      (this.options_.live
        ? "https://tokenized.pay.bka.sh/v1.2.0-beta/tokenized"
        : "https://tokenized.sandbox.bka.sh/v1.2.0-beta/tokenized")
    ).replace(/\/$/, "")
  }

  private async token() {
    if (this.token_ && this.token_.expires > Date.now() + 60_000) return this.token_.value
    const res = await fetch(`${this.baseUrl}/checkout/token/grant`, {
      signal: timeoutSignal(),
      method: "POST",
      headers: {
        "content-type": "application/json",
        accept: "application/json",
        username: this.options_.username,
        password: this.options_.password,
      },
      body: JSON.stringify({ app_key: this.options_.app_key, app_secret: this.options_.app_secret }),
    })
    const json: any = await res.json().catch(() => ({}))
    if (!json.id_token) throw new MedusaError(MedusaError.Types.UNEXPECTED_STATE, `bKash token: ${json.statusMessage || json.msg || "failed"}`)
    this.token_ = { value: json.id_token, expires: Date.now() + (Number(json.expires_in) || 3600) * 1000 }
    return this.token_.value
  }

  private async call(path: string, body: Record<string, unknown>) {
    const res = await fetch(`${this.baseUrl}${path}`, {
      signal: timeoutSignal(),
      method: "POST",
      headers: {
        "content-type": "application/json",
        accept: "application/json",
        authorization: await this.token(),
        "x-app-key": this.options_.app_key,
      },
      body: JSON.stringify(body),
    })
    return (await res.json().catch(() => ({}))) as Record<string, any>
  }

  /** Create the bKash payment and return the page to send the customer to. */
  async createGatewaySession(p: { amount: number; payerReference: string; invoice: string; callbackURL: string }) {
    const json = await this.call("/checkout/create", {
      mode: "0011",
      payerReference: p.payerReference || "customer",
      callbackURL: p.callbackURL,
      amount: p.amount.toFixed(2),
      currency: "BDT",
      intent: "sale",
      merchantInvoiceNumber: p.invoice.slice(0, 40),
    })
    if (!json.bkashURL || !json.paymentID) {
      throw new MedusaError(MedusaError.Types.UNEXPECTED_STATE, `bKash: ${json.statusMessage || "could not start payment"}`)
    }
    return { url: json.bkashURL as string, paymentID: json.paymentID as string }
  }

  async execute(paymentID: string) {
    return this.call("/checkout/execute", { paymentID })
  }

  async queryPayment(paymentID: string) {
    return this.call("/checkout/payment/status", { paymentID })
  }

  private async completed(data: Record<string, unknown>) {
    if (data.transactionStatus === "Completed" && data.trxID) return data
    if (!data.paymentID) return null
    const q = await this.queryPayment(String(data.paymentID))
    return q.transactionStatus === "Completed" ? { ...data, trxID: q.trxID, transactionStatus: "Completed" } : null
  }

  async initiatePayment(input: InitiatePaymentInput): Promise<InitiatePaymentOutput> {
    return {
      id: `bk_${Date.now().toString(36)}`,
      status: PaymentSessionStatus.PENDING,
      data: { ...(input.data || {}), amount: Number(input.amount), currency: "BDT" },
    }
  }

  async updatePayment(input: UpdatePaymentInput): Promise<UpdatePaymentOutput> {
    return { data: { ...(input.data || {}), amount: Number(input.amount) } }
  }

  async authorizePayment(input: AuthorizePaymentInput): Promise<AuthorizePaymentOutput> {
    const done = await this.completed(input.data || {})
    return done
      ? { status: PaymentSessionStatus.CAPTURED, data: done }
      : { status: PaymentSessionStatus.PENDING, data: input.data }
  }

  async capturePayment(input: CapturePaymentInput): Promise<CapturePaymentOutput> {
    return { data: input.data }
  }

  async refundPayment(input: RefundPaymentInput): Promise<RefundPaymentOutput> {
    const d = input.data || {}
    const json = await this.call("/checkout/payment/refund", {
      paymentID: d.paymentID,
      trxID: d.trxID,
      amount: Number(input.amount).toFixed(2),
      sku: "refund",
      reason: "KeenCares refund",
    })
    if (json.transactionStatus !== "Completed") {
      throw new MedusaError(MedusaError.Types.UNEXPECTED_STATE, `bKash refund failed: ${json.statusMessage || "unknown"}`)
    }
    return { data: { ...d, refundTrxID: json.refundTrxID } }
  }

  async cancelPayment(input: CancelPaymentInput): Promise<CancelPaymentOutput> {
    return { data: input.data }
  }

  async deletePayment(input: DeletePaymentInput): Promise<DeletePaymentOutput> {
    return { data: input.data }
  }

  async retrievePayment(input: RetrievePaymentInput): Promise<RetrievePaymentOutput> {
    return { data: input.data?.paymentID ? { ...input.data, ...(await this.queryPayment(String(input.data.paymentID))) } : input.data }
  }

  async getPaymentStatus(input: GetPaymentStatusInput): Promise<GetPaymentStatusOutput> {
    const done = await this.completed(input.data || {})
    return { status: done ? PaymentSessionStatus.CAPTURED : PaymentSessionStatus.PENDING, data: input.data }
  }

  async getWebhookActionAndData() {
    // bKash tokenized checkout confirms through the customer callback, not webhooks
    return { action: "not_supported" as const }
  }
}
