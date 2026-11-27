// Stand-in for SSLCommerz, bKash, Steadfast, Pathao, CarryBee, BulkSMSBD, Meta CAPI and GA4 (testing only)
const http = require("http")
const log = []
const ssl = {}      // tran_id -> {amount, val_id, paid, value_a, success_url, fail_url}
const bk = {}       // paymentID -> {amount, callbackURL, status, trxID}
const sf = {}       // consignment_id -> {status, polls}
const pt = {}       // consignment_id -> {status}
const cb = {}       // consignment_id -> {status}
let n = 1000
const json = (res, obj, code = 200) => { res.writeHead(code, { "content-type": "application/json" }); res.end(JSON.stringify(obj)) }
// the gateway's own page, where the shopper approves or cancels (the real ones ask for a PIN or card)
const approvalPage = (res, name, pay, cancel) => {
  res.writeHead(200, { "content-type": "text/html" })
  res.end(`<!doctype html><title>${name} (mock)</title><h1>${name} (mock)</h1><a href="${pay}">Pay</a> <a href="${cancel}">Cancel</a>`)
}
const readBody = (req) => new Promise((r) => { const c = []; req.on("data", (d) => c.push(d)); req.on("end", () => r(Buffer.concat(c))) })

http.createServer(async (req, res) => {
  const url = new URL(req.url, "http://localhost:4010")
  const p = url.pathname
  const raw = await readBody(req)
  let body = {}
  const ct = req.headers["content-type"] || ""
  try {
    if (ct.includes("json")) body = JSON.parse(raw.toString() || "{}")
    else if (ct.includes("multipart")) body = Object.fromEntries(await new Request("http://x", { method: "POST", headers: { "content-type": ct }, body: raw }).formData())
    else if (ct.includes("urlencoded")) body = Object.fromEntries(new URLSearchParams(raw.toString()))
  } catch {}
  const q = Object.fromEntries(url.searchParams)
  log.push({ at: Date.now(), method: req.method, path: p, query: q, body, headers: { authorization: req.headers.authorization, "api-key": req.headers["api-key"], "x-app-key": req.headers["x-app-key"], username: req.headers.username } })

  // ---------- SSLCommerz ----------
  if (p === "/ssl/gwprocess/v4/api.php") {
    if (!body.store_id || !body.tran_id || !body.success_url) return json(res, { status: "FAILED", failedreason: "missing fields" })
    // like the real gateway, opening a page again for the same tran_id keeps the earlier attempts (a second page
    // can be paid too: that is how money gets taken twice)
    const was = ssl[body.tran_id]
    ssl[body.tran_id] = { amount: body.total_amount, value_a: body.value_a, value_b: body.value_b, success_url: body.success_url, fail_url: body.fail_url, ipn_url: body.ipn_url, attempts: was?.attempts || [] }
    return json(res, { status: "SUCCESS", GatewayPageURL: `http://localhost:4010/ssl/pay?tran_id=${body.tran_id}`, sessionkey: "sess" + n++ })
  }
  if (p === "/ssl/pay" && !q.go) return approvalPage(res, "SSLCommerz", `/ssl/pay?tran_id=${encodeURIComponent(q.tran_id)}&go=1`, `/ssl/pay?tran_id=${encodeURIComponent(q.tran_id)}&go=1&fail=1`)
  if (p === "/ssl/pay") { // customer pays: mark paid and POST back to success_url like the real gateway
    const t = ssl[q.tran_id]; if (!t) return json(res, { error: "unknown" }, 404)
    const ok = q.fail !== "1"
    const a = { val_id: "val" + n++, amount: t.amount, status: ok ? "VALID" : "FAILED" }
    t.attempts.push(a)
    const fields = { tran_id: q.tran_id, val_id: a.val_id, amount: t.amount, status: a.status, value_a: t.value_a, value_b: t.value_b, currency: "BDT" }
    // the real gateway also posts the result server-to-server (IPN), whatever the browser does (?noipn=1 holds it
    // back, to test a payment whose order was not placed yet)
    if (t.ipn_url && !q.noipn) fetch(t.ipn_url, { method: "POST", headers: { "content-type": "application/x-www-form-urlencoded" }, body: new URLSearchParams(fields).toString() }).catch(() => {})
    res.writeHead(200, { "content-type": "text/html" })
    return res.end(`<form id=f method=post action="${ok ? t.success_url : t.fail_url}">${Object.entries(fields).map(([k, v]) => `<input type=hidden name="${k}" value="${v}">`).join("")}</form><script>document.getElementById('f').submit()</script>`)
  }
  if (p === "/ssl/validator/api/validationserverAPI.php") {
    const t = Object.entries(ssl).find(([, v]) => v.attempts.some((a) => a.val_id === q.val_id))
    const a = t?.[1].attempts.find((x) => x.val_id === q.val_id)
    if (!a || a.status !== "VALID") return json(res, { status: "INVALID_TRANSACTION" })
    return json(res, { status: "VALID", tran_id: t[0], val_id: q.val_id, amount: a.amount, currency: "BDT", bank_tran_id: "BT" + q.val_id })
  }
  if (p === "/ssl/validator/api/merchantTransIDvalidationAPI.php") {
    if (q.bank_tran_id) return json(res, { APIConnect: "DONE", status: "success", refund_ref_id: "RF" + n++ })
    const t = ssl[q.tran_id]
    if (!t) return json(res, { APIConnect: "DONE", no_of_trans_found: 0, element: [] })
    const element = t.attempts.length ? t.attempts.map((a) => ({ tran_id: q.tran_id, val_id: a.val_id, amount: a.amount, status: a.status, bank_tran_id: "BT" + a.val_id, card_type: "BKASH-BKash" })) : [{ tran_id: q.tran_id, amount: t.amount, status: "PENDING" }]
    return json(res, { APIConnect: "DONE", no_of_trans_found: element.length, element })
  }

  // ---------- bKash ----------
  if (p === "/bkash/checkout/token/grant") return req.headers.username ? json(res, { id_token: "tok" + n++, expires_in: 3600, refresh_token: "r" }) : json(res, { statusCode: "2001", statusMessage: "bad credentials" })
  if (p === "/bkash/checkout/create") {
    if (!req.headers.authorization || !req.headers["x-app-key"]) return json(res, { statusCode: "9999", statusMessage: "auth" })
    const id = "PAY" + n++; bk[id] = { amount: body.amount, callbackURL: body.callbackURL, status: "Initiated" }
    return json(res, { statusCode: "0000", paymentID: id, bkashURL: `http://localhost:4010/bkash/pay?paymentID=${id}`, amount: body.amount })
  }
  if (p === "/bkash/pay" && !q.go && !q.cancel) return approvalPage(res, "bKash", `/bkash/pay?paymentID=${encodeURIComponent(q.paymentID)}&go=1`, `/bkash/pay?paymentID=${encodeURIComponent(q.paymentID)}&go=1&cancel=1`)
  if (p === "/bkash/pay") { const t = bk[q.paymentID]; const st = q.cancel ? "cancel" : "success"; res.writeHead(302, { location: `${t.callbackURL}${t.callbackURL.includes("?") ? "&" : "?"}paymentID=${q.paymentID}&status=${st}` }); return res.end() }
  if (p === "/bkash/checkout/execute") {
    // like real bKash: execute takes the money, and a payment can be executed once only
    const t = bk[body.paymentID]
    if (!t) return json(res, { statusCode: "2002", statusMessage: "Invalid Payment ID" })
    if (t.executed) return json(res, { statusCode: "2117", statusMessage: "Payment execution already been called before" })
    t.executed = true; t.status = "Completed"; t.trxID = "TRX" + n++
    return json(res, { statusCode: "0000", paymentID: body.paymentID, trxID: t.trxID, transactionStatus: "Completed", amount: t.amount })
  }
  if (p === "/bkash/checkout/payment/status") { const t = bk[body.paymentID] || {}; return json(res, { statusCode: "0000", paymentID: body.paymentID, trxID: t.trxID, transactionStatus: t.status }) }
  if (p === "/bkash/checkout/payment/refund") return json(res, { statusCode: "0000", refundTrxID: "RTX" + n++, transactionStatus: "Completed" })

  // ---------- Steadfast ----------
  if (p === "/steadfast/create_order") {
    if (!req.headers["api-key"]) return json(res, { status: 401, message: "Unauthorized" }, 401)
    const id = n++; sf[id] = { status: "in_review", polls: 0 }
    return json(res, { status: 200, message: "Consignment has been created successfully.", consignment: { consignment_id: id, invoice: body.invoice, tracking_code: "SF" + id, status: "in_review", cod_amount: body.cod_amount } })
  }
  if (p === "/steadfast/get_balance") return req.headers["api-key"] ? json(res, { status: 200, current_balance: 0 }) : json(res, { status: 401, message: "Unauthorized" }, 401)
  const m = p.match(/^\/steadfast\/status_by_cid\/(\d+)/)
  if (m) { const t = sf[m[1]] || { status: "unknown" }; t.polls = (t.polls || 0) + 1; return json(res, { status: 200, delivery_status: t.status }) }
  const set = p.match(/^\/_set\/steadfast\/(\d+)\/(\w+)/)
  if (set) { sf[set[1]] = { ...(sf[set[1]] || {}), status: set[2] }; return json(res, { ok: true }) }

  // ---------- Pathao ----------
  if (p === "/pathao/aladdin/api/v1/issue-token") return json(res, { token_type: "Bearer", access_token: "ptok" + n++, expires_in: 432000 })
  if (p === "/pathao/aladdin/api/v1/orders" && req.method === "POST") { const id = "DL" + n++; pt[id] = { status: "Pending" }; return json(res, { code: 200, message: "Order Created Successfully", data: { consignment_id: id, merchant_order_id: body.merchant_order_id, order_status: "Pending", delivery_fee: 60 } }) }
  const po = p.match(/^\/pathao\/aladdin\/api\/v1\/orders\/(\w+)$/)
  if (po) return json(res, { code: 200, data: { consignment_id: po[1], order_status: (pt[po[1]] || {}).status || "Pending" } })
  if (p === "/pathao/aladdin/api/v1/user/success") return json(res, { code: 200, data: { customer: { total_delivery: 12, successful_delivery: body.phone?.endsWith("9") ? 3 : 11 } } })
  const pset = p.match(/^\/_set\/pathao\/(\w+)\/(\w+)/)
  if (pset) { pt[pset[1]] = { status: pset[2] }; return json(res, { ok: true }) }

  // ---------- CarryBee (Delivery API v2.0) ----------
  if (p.startsWith("/carrybee/")) {
    const h = req.headers
    if (!h["client-id"] || !h["client-secret"] || !h["client-context"]) return json(res, { error: true, message: "Unauthorized" }, 401)
    if (p === "/carrybee/api/v2/stores") return json(res, { error: false, message: "Store list", data: { stores: [{ id: "cb_store", name: "Mock store", is_active: true, is_approved: true }] } })
    if (p === "/carrybee/api/v2/orders" && req.method === "POST") {
      // the documented rules a booking can break
      const causes = {}
      const length = (k, min, max) => { const v = String(body[k] || ""); if (v.length < min || v.length > max) causes[k] = [{ type: v.length < min ? "min" : "max" }] }
      if (!body.store_id) causes.store_id = [{ type: "required" }]
      length("recipient_name", 2, 99)
      length("recipient_address", 10, 200)
      length("recipient_phone", 11, 14)
      for (const [k, min, max] of [["item_weight", 1, 25000], ["collectable_amount", 0, 100000]]) if (!Number.isInteger(body[k]) || body[k] < min || body[k] > max) causes[k] = [{ type: "range" }]
      if (Object.keys(causes).length) return json(res, { error: true, message: "Validation error", causes }, 422)
      const id = "FX" + n++; cb[id] = { status: "Pending" }
      return json(res, { error: false, message: "Order created successfully", data: { order: { consignment_id: id, store_id: body.store_id, merchant_order_id: body.merchant_order_id, collectable_amount: String(body.collectable_amount), cod_fee: 15, delivery_fee: "60" } } }, 201)
    }
    const d = p.match(/^\/carrybee\/api\/v2\/orders\/(\w+)\/details$/)
    if (d) return cb[d[1]] ? json(res, { error: false, message: "Order details", data: { consignment_id: d[1], transfer_status: cb[d[1]].status } }) : json(res, { error: true, message: "Order not found" }, 404)
  }
  const cset = p.match(/^\/_set\/carrybee\/(\w+)\/([\w-]+)/)
  if (cset) { cb[cset[1]] = { status: cset[2] }; return json(res, { ok: true }) }

  // ---------- SMS / Meta / GA ----------
  if (p === "/sms/api/smsapi") return json(res, { response_code: 202, success_message: "SMS Submitted Successfully", message_id: n++ }) // BulkSMSBD
  if (p === "/sms/sendsms") return json(res, { error: 0, msg: "Request successfully submitted", data: { request_id: n++ } }) // Alpha SMS
  if (/^\/graph\/v[\d.]+\/\w+\/events/.test(p)) return json(res, { events_received: (body.data || []).length, fbtrace_id: "x" })
  if (p === "/ga/mp/collect") { res.writeHead(204); return res.end() }

  if (p === "/_log") return json(res, log.filter((l) => !q.path || l.path.includes(q.path)))
  if (p === "/_reset") { log.length = 0; return json(res, { ok: true }) }
  json(res, { error: "no mock for " + p }, 404)
}).listen(4010, () => console.log("mock on 4010"))
