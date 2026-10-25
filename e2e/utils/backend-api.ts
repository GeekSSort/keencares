import crypto from "node:crypto"
import { APIRequestContext, APIResponse, request as playwrightRequest } from "@playwright/test"
import { ENV } from "../config/env"

/**
 * Direct client for the Medusa Store API (no browser).
 *
 * Rate limits are in-memory and keyed by IP + route. Each client sends its own X-Forwarded-For,
 * so one test's requests never eat another test's allowance and the suite can be re-run at once.
 */
export class BackendApi {
  private constructor(private ctx: APIRequestContext, readonly ip: string) {}

  static async create(): Promise<BackendApi> {
    const ip = `10.${crypto.randomInt(1, 255)}.${crypto.randomInt(0, 255)}.${crypto.randomInt(1, 255)}`
    const ctx = await playwrightRequest.newContext({
      baseURL: ENV.backend,
      extraHTTPHeaders: { "x-publishable-api-key": ENV.publishableKey, "x-forwarded-for": ip },
    })
    return new BackendApi(ctx, ip)
  }

  post(path: string, data?: unknown, headers?: Record<string, string>): Promise<APIResponse> {
    return this.ctx.post(path, { data, headers, maxRedirects: 0 })
  }

  get(path: string, params?: Record<string, string | number>, headers?: Record<string, string>): Promise<APIResponse> {
    return this.ctx.get(path, { params, headers, maxRedirects: 0 })
  }

  delete(path: string): Promise<APIResponse> {
    return this.ctx.delete(path)
  }

  // ---- auth helpers -------------------------------------------------------
  requestOtp(phone: string) {
    return this.post("/store/otp/request", { phone })
  }

  verifyOtp(phone: string, code: string, name?: string) {
    return this.post("/store/otp/verify", { phone, code, name })
  }

  register(body: { phone: string; code: string; password: string; name: string; email?: string }) {
    return this.post("/store/phone-auth/register", body)
  }

  login(phone: string, password: string) {
    return this.post("/store/phone-auth/login", { phone, password })
  }

  resetPassword(phone: string, code: string, password: string) {
    return this.post("/store/phone-auth/reset", { phone, code, password })
  }

  me(token: string) {
    return this.get("/store/customers/me", undefined, { authorization: `Bearer ${token}` })
  }

  // ---- orders ----------------------------------------------------------------
  track(phone: unknown, order: unknown) {
    return this.post("/store/kc/track", { phone, order })
  }

  /** The tracked order, for assertions on its steps and courier. */
  async trackedOrder(phone: string, order: number): Promise<any> {
    return (await (await this.track(phone, order)).json()).order
  }

  confirmation(orderId: string, token: string) {
    return this.get(`/store/order-confirmations/${orderId}`, { t: token })
  }

  decide(orderId: string, token: string | null, decision: "confirm" | "cancel") {
    return this.post(`/store/order-confirmations/${orderId}`, { t: token, decision })
  }

  /** Order retrieval must verify ownership, including for this direct API client. */
  order(orderId: string, token?: string) {
    return this.get(`/store/orders/${orderId}`, undefined, token ? { authorization: `Bearer ${token}` } : undefined)
  }

  // ---- catalogue --------------------------------------------------------------
  async productId(handle: string): Promise<string> {
    return (await (await this.get("/store/products", { handle, fields: "id" })).json()).products[0].id
  }

  /** Handle of a product whose every variant is out of stock, or null. */
  async soldOutHandle(): Promise<string | null> {
    const res = await this.get("/store/products", { limit: 400, fields: "handle,*variants,+variants.inventory_quantity" })
    const { products } = await res.json()
    const p = (products as any[]).find((x) => x.variants?.length && x.variants.every((v: any) => v.manage_inventory && !v.allow_backorder && (v.inventory_quantity ?? 0) <= 0))
    return p?.handle ?? null
  }

  // ---- content ----------------------------------------------------------------
  createTicket(body: Record<string, unknown>) {
    return this.post("/store/support-tickets", body)
  }

  createReview(body: Record<string, unknown>) {
    return this.post("/store/reviews", body)
  }

  reviews(productId: string) {
    return this.get("/store/reviews", { product_id: productId })
  }

  stockAlert(body: Record<string, unknown>) {
    return this.post("/store/stock-alerts", body)
  }

  paymentReturn(gateway: "sslcommerz" | "bkash", params: Record<string, string>) {
    return this.get(`/payments/${gateway}/return`, params)
  }

  dispose() {
    return this.ctx.dispose()
  }
}
