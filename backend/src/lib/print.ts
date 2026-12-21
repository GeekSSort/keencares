import { MedusaContainer } from "@medusajs/framework/types"
import { ContainerRegistrationKeys } from "@medusajs/framework/utils"
import { code128Svg, escapeHtml as e, qrSvg } from "./barcode"
import { getTax } from "./tax"
import { env, storefrontUrl } from "./urls"
import { taka } from "./taka"
import { LOGO_SVG } from "./brand-logo"
import { ORDER_FIELDS } from "./orders"
import { courierLabel } from "./courier-settings"
import { DEFAULT_FIT, DEFAULT_RECEIPT, type ReceiptFit, type ReceiptSettings, STANDARD_THANKS } from "./receipt-settings"

export type DocType = "invoice" | "slip" | "label" | "receipt"

export const store = () => ({
  name: env("STORE_NAME", "KeenCares"),
  phone: env("STORE_PHONE", env("SUPPORT_PHONE", "")),
  email: env("STORE_EMAIL", ""),
  bin: env("STORE_BIN", ""),
  tradeLicense: env("STORE_TRADE_LICENSE", ""),
  web: storefrontUrl().replace(/^https?:\/\//, ""),
})

const PAY: Record<string, string> = {
  pp_system_default: "Cash on Delivery",
  pp_bkash_bkash: "bKash",
  pp_sslcommerz_sslcommerz: "Card / mobile banking (SSLCommerz)",
}

export async function ordersForPrint(container: MedusaContainer, ids: string[]) {
  const query = container.resolve(ContainerRegistrationKeys.QUERY)
  const { data } = await query.graph({
    entity: "order",
    fields: [
      ...ORDER_FIELDS,
      "subtotal", "item_subtotal", "shipping_total", "discount_total", "tax_total", "shipping_methods.name",
      "items.variant_sku", "items.variant_title", "items.product.metadata", "items.metadata", "items.compare_at_unit_price",
    ],
    filters: { id: ids },
  })
  // the tax name and registration number come from the Tax page, not from the server's settings file
  const tax = await getTax(container)
  // keep the order the ids were given in
  return (ids.map((id) => (data as any[]).find((o) => o.id === id)).filter(Boolean) as any[]).map((o) => ({ ...o, kc_tax: tax }))
}

const pays = (o: any) => (o.payment_collections || []).flatMap((pc: any) => pc.payments || [])
const provider = (o: any) => pays(o)[0]?.provider_id || "pp_system_default"
const isPaid = (o: any) => provider(o) !== "pp_system_default" || pays(o).some((p: any) => p.captured_at)
const name = (o: any) => [o.shipping_address?.first_name, o.shipping_address?.last_name].filter(Boolean).join(" ")
const addr = (o: any) => [o.shipping_address?.address_1, o.shipping_address?.address_2, o.shipping_address?.city].filter(Boolean).join(", ")
const date = (d: string) => new Date(d).toLocaleDateString("en-GB", { day: "2-digit", month: "short", year: "numeric", timeZone: "Asia/Dhaka" })
const variantLabel = (i: any) => (i.variant_title && !["Default", "Default variant", i.product_title].includes(i.variant_title) ? i.variant_title : "")

function invoice(o: any) {
  const s = store()
  const paid = isPaid(o)
  const rows = (o.items || [])
    .map((i: any, n: number) => `<tr>
      <td>${n + 1}</td>
      <td><b>${e(i.product_title || i.title)}</b>${variantLabel(i) ? `<div class="muted">${e(variantLabel(i))}</div>` : ""}${i.metadata?.kc_bundle_title ? `<div class="chip">Bundle: ${e(i.metadata.kc_bundle_title)}</div>` : ""}${i.variant_sku ? `<div class="muted">SKU ${e(i.variant_sku)}</div>` : ""}</td>
      <td class="r">${i.quantity}</td>
      <td class="r">${taka(i.unit_price)}</td>
      <td class="r"><b>${taka(Number(i.unit_price) * Number(i.quantity))}</b></td>
    </tr>`)
    .join("")
  return `<section class="page a4">
    <header class="inv-head">
      <div class="logo">${LOGO_SVG}</div>
      <div class="r">
        <div class="doc-title">INVOICE</div>
        <div class="muted">ক্যাশ মেমো</div>
      </div>
    </header>
    <div class="band"></div>
    <div class="grid3">
      <div><div class="cap">Invoice</div><div class="big">KC-${o.display_id}</div><div>${date(o.created_at)}</div></div>
      <div><div class="cap">Bill &amp; ship to</div><b>${e(name(o))}</b><div>${e(o.shipping_address?.phone)}</div><div>${e(addr(o))}</div></div>
      <div><div class="cap">Payment</div><b>${e(PAY[provider(o)] || provider(o))}</b><div class="stamp ${paid ? "paid" : "due"}">${paid ? "PAID" : "CASH ON DELIVERY"}</div></div>
    </div>
    <table class="items">
      <thead><tr><th>#</th><th>Product</th><th class="r">Qty</th><th class="r">Price</th><th class="r">Amount</th></tr></thead>
      <tbody>${rows}</tbody>
    </table>
    <div class="totals">
      <div><span>Items</span><span>${taka(o.item_subtotal ?? o.subtotal)}</span></div>
      ${Number(o.discount_total) ? `<div><span>Discount</span><span>−${taka(o.discount_total)}</span></div>` : ""}
      <div><span>Delivery${o.shipping_methods?.[0]?.name ? ` (${e(o.shipping_methods[0].name)})` : ""}</span><span>${Number(o.shipping_total) ? taka(o.shipping_total) : "Free"}</span></div>
      ${Number(o.tax_total) ? `<div><span>${e(taxLabel(o))}</span><span>${taka(o.tax_total)}</span></div>` : ""}
      <div class="grand"><span>${paid ? "Total paid" : "Amount to pay"}</span><span>${taka(o.total)}</span></div>
    </div>
    <div class="barcode">${code128Svg(`KC${o.display_id}`, { height: 40, module: 1.6 })}${qrSvg(`KC${o.display_id}`, 72)}</div>
    <footer class="inv-foot">
      <div><b>Thank you for shopping with ${e(s.name)}!</b> 100% original products. Keep this invoice for returns and warranty.</div>
      <div class="muted">${e(s.name)}${s.phone ? ` · ${e(s.phone)}` : ""}${s.email ? ` · ${e(s.email)}` : ""} · ${e(s.web)}${taxNo(o, s.bin) ? ` · ${e(taxNo(o, s.bin))}` : ""}${s.tradeLicense ? ` · Trade licence ${e(s.tradeLicense)}` : ""}</div>
    </footer>
  </section>`
}

function slip(o: any) {
  const rows = (o.items || [])
    .map((i: any) => {
      const m = i.product?.metadata || {}
      return `<tr>
        <td class="box">☐</td>
        <td><b>${e(i.product_title || i.title)}</b>${variantLabel(i) ? ` <span class="muted">${e(variantLabel(i))}</span>` : ""}${i.metadata?.kc_bundle_title ? `<div class="chip">Bundle: ${e(i.metadata.kc_bundle_title)}</div>` : ""}</td>
        <td class="mono">${e(i.variant_sku || "")}</td>
        <td class="mono">${e(m.kc_batch || "")}${m.kc_expiry ? `<div class="muted">exp ${e(m.kc_expiry)}</div>` : ""}</td>
        <td class="r qty">${i.quantity}</td>
      </tr>`
    })
    .join("")
  const units = (o.items || []).reduce((n: number, i: any) => n + Number(i.quantity), 0)
  const note = o.metadata?.kc_note
  return `<section class="page a4">
    <header class="slip-head">
      <div class="logo">${LOGO_SVG}</div>
      <div><div class="doc-title">PACKING SLIP</div><div class="muted">${date(o.created_at)} · ${units} unit${units === 1 ? "" : "s"}</div></div>
      <div class="order-no">#${o.display_id}</div>
      <div>${code128Svg(`KC${o.display_id}`, { height: 46, module: 1.8 })}</div>
    </header>
    <div class="grid2">
      <div><div class="cap">Customer</div><b>${e(name(o))}</b> · ${e(o.shipping_address?.phone)}<div>${e(addr(o))}</div></div>
      <div><div class="cap">Delivery / payment</div><b>${e(o.shipping_methods?.[0]?.name || "")}</b><div>${isPaid(o) ? "PAID online" : `COD: collect <b>${taka(o.total)}</b>`}</div></div>
    </div>
    ${note ? `<div class="note">📝 Rider note: ${e(note)}</div>` : ""}
    <table class="items check">
      <thead><tr><th></th><th>Product</th><th>SKU</th><th>Batch / expiry</th><th class="r">Qty</th></tr></thead>
      <tbody>${rows}</tbody>
    </table>
    <div class="sign">
      <div>Picked by ____________________</div><div>Checked by ____________________</div><div>Packed at ______ : ______</div>
    </div>
    <p class="muted small">Check: seal intact · expiry ≥ 6 months · invoice inside · fragile items bubble-wrapped.</p>
  </section>`
}

function label(o: any) {
  const s = store()
  const c = o.metadata?.kc_courier
  const cod = isPaid(o) ? 0 : Number(o.total)
  const units = (o.items || []).reduce((n: number, i: any) => n + Number(i.quantity), 0)
  return `<section class="page label">
    <div class="lab-top">
      <div class="lab-logo">${LOGO_SVG}</div>
      <div class="lab-courier">${c ? e(courierLabel(c.name).toUpperCase()) : e(o.shipping_methods?.[0]?.name || "")}</div>
    </div>
    <div class="lab-to">
      <div class="cap">TO</div>
      <div class="lab-name">${e(name(o))}</div>
      <div class="lab-phone">${e(o.shipping_address?.phone)}</div>
      <div class="lab-addr">${e(addr(o))}</div>
      ${o.shipping_address?.city ? `<div class="lab-city">${e(o.shipping_address.city)}</div>` : ""}
    </div>
    <div class="lab-cod ${cod ? "" : "paid"}">
      ${cod ? `<div class="cap">COLLECT CASH</div><div class="lab-amount">${taka(cod)}</div>` : `<div class="lab-amount">PAID — DO NOT COLLECT</div>`}
    </div>
    <div class="lab-bar">${code128Svg(c?.tracking_code || `KC${o.display_id}`, { height: 60, module: 2 })}</div>
    <div class="lab-meta">
      <span>Order <b>#${o.display_id}</b></span><span>${units} item${units === 1 ? "" : "s"}</span><span>${date(o.created_at)}</span>
    </div>
    ${o.metadata?.kc_note ? `<div class="lab-note">📝 ${e(o.metadata.kc_note)}</div>` : ""}
    <div class="lab-from"><b>From:</b> ${e(s.name)}${s.phone ? ` · ${e(s.phone)}` : ""}</div>
  </section>`
}

/** "VAT 15%" / "GST 18%" as the shop named it; the rate is left off when products on the order differ. */
const taxLabel = (o: any) => `${o.kc_tax?.name || "VAT"}${o.kc_tax?.included ? " (included in the prices)" : ""}`
/** The registration number line: "VAT no. 123" from the Tax page, else the BIN from the server settings. */
const taxNo = (o: any, bin: string) => (o.kc_tax?.number ? `${o.kc_tax.name || "VAT"} no. ${o.kc_tax.number}` : bin ? `BIN ${bin}` : "")

/** Money already given back on this order at the counter (order.metadata.kc_returns). */
const returned = (o: any) => ((o.metadata?.kc_returns || []) as any[]).reduce((s, r) => s + Number(r.amount || 0), 0)

/** Till receipt for a counter sale, on a 58 or 80 mm roll, with the parts the owner chose on Shop settings > Receipt. */
function receipt(o: any, r: ReceiptSettings = DEFAULT_RECEIPT) {
  const s = store()
  const METHOD = { cash: "Cash", bkash: "bKash", card: "Card", due: "On credit (due)" } as Record<string, string>
  const paidBy = METHOD[o.metadata?.kc_counter_payment] || PAY[provider(o)] || "Cash"
  // a sale paid in two parts, or partly on credit, lists each part
  const parts = Object.entries((o.metadata?.kc_counter_parts || {}) as Record<string, number>)
  const paidRows = parts.length > 1 || parts[0]?.[0] === "due"
    ? parts.map(([m, a]) => `<div class="rc-row"><span>${e(METHOD[m] || m)}</span><span>${taka(Number(a))}</span></div>`).join("")
    : `<div class="rc-row"><span>Paid by</span><span>${e(paidBy)}</span></div>`
  const rows = (o.items || [])
    .map((i: any) => `<tr><td>${e(i.product_title || i.title)}${variantLabel(i) ? ` <span class="muted">${e(variantLabel(i))}</span>` : ""}<div class="muted">${i.quantity} × ${taka(i.unit_price)}</div></td><td class="r">${taka(Number(i.unit_price) * Number(i.quantity))}</td></tr>`)
    .join("")
  const sh = r.show
  const head = [
    sh.logo ? `<div class="rc-logo" role="img" aria-label="${e(s.name)}">${LOGO_SVG}</div>` : `<div class="rc-name">${e(s.name)}</div>`,
    sh.phone && s.phone ? `<div>${e(s.phone)}</div>` : "",
    sh.tax_no && taxNo(o, s.bin) ? `<div>${e(taxNo(o, s.bin))}</div>` : "",
  ].join("")
  const code = sh.barcode || sh.qr
  const lines = (en: string, bn: string) => [en, bn].filter(Boolean).map((t) => `<div>${e(t)}</div>`).join("")
  const thanks = r.thanks_en || r.thanks_bn ? lines(r.thanks_en, r.thanks_bn) : `<div>${STANDARD_THANKS}</div>`
  const keep = r.return_days
    ? `Returns within ${r.return_days} day${r.return_days === 1 ? "" : "s"} with this receipt.${code ? " We scan the code above." : ""}`
    : `Keep this receipt for returns${code ? ": we scan the code above." : "."}`
  return `<section class="page receipt">
    <div class="rc-head">${head}</div>
    <div class="rc-row"><span>Receipt KC-${o.display_id}</span><span>${new Date(o.created_at).toLocaleString("en-GB", { day: "2-digit", month: "short", year: "numeric", hour: "2-digit", minute: "2-digit", timeZone: "Asia/Dhaka" })}</span></div>
    ${sh.customer && name(o) && name(o) !== "Walk-in customer" ? `<div>${e(name(o))}${o.shipping_address?.phone ? ` · ${e(o.shipping_address.phone)}` : ""}</div>` : ""}
    <table class="rc-items"><tbody>${rows}</tbody></table>
    <div class="rc-row"><span>Items</span><span>${taka(o.item_subtotal ?? o.subtotal)}</span></div>
    ${Number(o.discount_total) ? `<div class="rc-row"><span>Discount</span><span>−${taka(o.discount_total)}</span></div>` : ""}
    ${Number(o.tax_total) ? `<div class="rc-row"><span>${e(taxLabel(o))}</span><span>${taka(o.tax_total)}</span></div>` : ""}
    ${returned(o) ? `<div class="rc-row"><span>Returned, money given back</span><span>−${taka(returned(o))}</span></div>` : ""}
    <div class="rc-row rc-total"><span>${returned(o) ? "Total after returns" : "Total"}</span><span>${taka(o.total)}</span></div>
    ${paidRows}
    ${o.metadata?.kc_counter_trx ? `<div class="rc-row"><span>bKash TrxID</span><span>${e(o.metadata.kc_counter_trx)}</span></div>` : ""}
    ${sh.barcode ? `<div class="rc-bar">${code128Svg(`KC${o.display_id}`, { height: 36, module: 1.4 })}</div>` : ""}
    ${sh.qr ? `<div class="rc-qr">${qrSvg(`KC${o.display_id}`, 88)}</div>` : ""}
    <div class="rc-foot">${thanks}<div>${keep}</div>${lines(r.footer_en, r.footer_bn)}${sh.web && s.web ? `<div>${e(s.web)}</div>` : ""}</div>
  </section>`
}

/** A made-up counter sale, for the receipt's live preview on Shop settings and the test receipt of a till computer. Never saved. */
export function sampleReceiptOrder() {
  const items = [
    { product_title: "Omega 3 Fish Oil 1000 mg", quantity: 2, unit_price: 950 },
    { product_title: "Baby Lotion 200 ml", quantity: 1, unit_price: 420 },
    { product_title: "Vitamin C 500 mg, 30 tablets", quantity: 1, unit_price: 260 },
  ]
  const total = items.reduce((t, i) => t + i.quantity * i.unit_price, 0)
  return {
    id: "sample", display_id: 1234, created_at: new Date().toISOString(), items, item_subtotal: total, discount_total: 0, tax_total: 0, total,
    shipping_address: { first_name: "Rahima", last_name: "Akter", phone: "01700000000" },
    metadata: { kc_counter_payment: "cash", kc_counter_parts: { cash: total } },
  }
}

const CSS = `
*{box-sizing:border-box}body{margin:0;background:#e9ece8;font-family:"Hind Siliguri","Segoe UI",Arial,sans-serif;color:#10201A;font-size:13px}
.toolbar{position:sticky;top:0;z-index:5;display:flex;gap:8px;align-items:center;justify-content:center;padding:10px;background:#10201A;color:#fff}
.toolbar button{height:38px;padding:0 18px;border-radius:999px;border:2px solid #10201A;background:#BDEB3B;font-weight:800;font-size:14px;cursor:pointer}
.page{background:#fff;margin:16px auto;box-shadow:0 4px 18px rgba(0,0,0,.12);position:relative;overflow:hidden}
.a4{width:210mm;min-height:297mm;padding:14mm}
.label{width:100mm;height:150mm;padding:5mm;border:2px solid #000;display:flex;flex-direction:column;gap:3mm}
.muted{color:#5b6b62}.small{font-size:11px}.r{text-align:right}.mono{font-family:ui-monospace,monospace;font-size:12px}
.chip{display:inline-block;margin-top:2px;padding:0 6px;border-radius:99px;background:#BDEB3B;font-size:10px;font-weight:800}
.inv-head{display:flex;justify-content:space-between;align-items:center}.logo svg{height:44px;width:auto}
.doc-title{font-size:30px;font-weight:900;letter-spacing:.04em}
.band{height:8px;margin:10px 0 16px;border-radius:99px;background:linear-gradient(90deg,#00873F 0 70%,#BDEB3B 70%)}
.grid3{display:grid;grid-template-columns:1fr 1.4fr 1fr;gap:14px;margin-bottom:16px}.grid2{display:grid;grid-template-columns:1fr 1fr;gap:14px;margin:12px 0}
.cap{font-size:10px;font-weight:800;text-transform:uppercase;letter-spacing:.12em;color:#00873F;margin-bottom:3px}
.big{font-size:20px;font-weight:900}
.stamp{display:table;margin-top:6px;padding:3px 10px;border:2px solid;border-radius:6px;font-weight:900;letter-spacing:.06em;transform:rotate(-3deg)}
.stamp.paid{color:#00873F}.stamp.due{color:#b45309}
table.items{width:100%;border-collapse:collapse;margin-top:6px}
table.items th{background:#10201A;color:#fff;text-align:left;padding:8px;font-size:11px;text-transform:uppercase;letter-spacing:.06em}
table.items td{padding:9px 8px;border-bottom:1px dashed #cfd8d2;vertical-align:top}
table.items tbody tr:nth-child(even) td{background:#f5f8f6}
.totals{margin:14px 0 0 auto;width:280px}.totals div{display:flex;justify-content:space-between;padding:4px 0}
.totals .grand{margin-top:6px;padding:10px 12px;border-radius:10px;background:#00873F;color:#fff;font-size:17px;font-weight:900}
.barcode{margin-top:18px;display:flex;align-items:center;gap:16px}.barcode svg{height:52px;width:auto}.barcode svg[shape-rendering]{height:72px}
.inv-foot{position:absolute;left:14mm;right:14mm;bottom:12mm;border-top:2px solid #10201A;padding-top:8px;display:grid;gap:4px}
.slip-head{display:flex;align-items:center;justify-content:space-between;gap:10px;border-bottom:3px solid #10201A;padding-bottom:10px}
.order-no{font-size:44px;font-weight:900}.slip-head svg{height:62px;width:auto}.slip-head .logo svg{height:34px}
.note{margin:8px 0;padding:8px 10px;border-radius:8px;background:#FFF4C2;font-weight:700}
table.check td.box{font-size:20px;width:28px}.qty{font-size:20px;font-weight:900}
.sign{display:flex;justify-content:space-between;margin-top:26px;font-weight:700}
.lab-top{display:flex;justify-content:space-between;align-items:center;border-bottom:2px solid #000;padding-bottom:2mm}
.lab-logo svg{height:26px;width:auto}.lab-courier{font-weight:900;font-size:16px;letter-spacing:.08em}
.lab-to{flex:1}.lab-name{font-size:20px;font-weight:900;line-height:1.1}.lab-phone{font-size:24px;font-weight:900;letter-spacing:.02em}
.lab-addr{font-size:14px;line-height:1.3;margin-top:1mm}.lab-city{display:inline-block;margin-top:1.5mm;padding:1px 8px;border:2px solid #000;border-radius:6px;font-weight:900;font-size:15px;text-transform:uppercase}
.lab-cod{border:3px solid #000;border-radius:3mm;padding:2mm 3mm;text-align:center}.lab-cod .cap{color:#000}
.lab-amount{font-size:28px;font-weight:900}.lab-cod.paid .lab-amount{font-size:17px}
.lab-bar{text-align:center}.lab-bar svg{width:100%;height:auto;max-height:24mm}
.lab-meta{display:flex;justify-content:space-between;font-size:12px}.lab-note{font-size:12px;font-weight:700}
.lab-from{border-top:1px dashed #000;padding-top:1.5mm;font-size:10px}
.receipt{width:80mm;padding:4mm 4mm 8mm;font-size:12px;line-height:1.35}
.rc-head{text-align:center;border-bottom:1px dashed #000;padding-bottom:2mm;margin-bottom:2mm}.rc-logo svg{height:40px;width:auto;max-width:100%;filter:brightness(0)}
.rc-row{display:flex;justify-content:space-between;gap:8px}.rc-total{font-size:16px;font-weight:900;border-top:1px dashed #000;border-bottom:1px dashed #000;padding:1.5mm 0;margin:1.5mm 0}
.rc-items{width:100%;border-collapse:collapse;margin:2mm 0;border-top:1px dashed #000;border-bottom:1px dashed #000}.rc-items td{padding:1.2mm 0;vertical-align:top}
.rc-name{font-size:18px;font-weight:900}.rc-bar{text-align:center;margin-top:3mm}.rc-bar svg{height:36px;width:auto;max-width:100%}.rc-qr{text-align:center;margin-top:2mm}.rc-foot{text-align:center;margin-top:2mm}
@page{margin:0}
@media print{
  body{background:#fff}.toolbar{display:none}.page{margin:0;box-shadow:none;page-break-after:always;break-after:page}
  .label{border:none}
}
`

export type PrintOptions = {
  /** how the receipt looks (Shop settings > Receipt) */
  receipt?: ReceiptSettings
  /** how it fits the till computer's printer */
  fit?: ReceiptFit
  /** receipts per sale (each on its own page) */
  copies?: number
  /** the settings' live preview: no toolbar, no print script */
  preview?: boolean
  /** a test receipt: a ruler across the printing width, to see whether the printer cuts an edge off */
  test?: boolean
}

/** The receipt's size and place on the roll, from the shop's paper and this printer's fit. */
function receiptCss(r: ReceiptSettings, f: ReceiptFit) {
  const width = Math.min(f.width || r.paper, r.paper)
  const font = { small: 11, normal: 12, large: 14 }[r.size]
  return `.receipt{width:${width}mm;padding:4mm ${f.margin}mm ${f.feed}mm;font-size:${font}px;left:${f.shift}mm}
.rc-ruler{margin:0 -${f.margin}mm 3mm;text-align:center;font-size:10px;font-weight:700}
.rc-ruler i{display:block;height:3mm;margin-top:1mm;border-left:1px solid #000;border-right:1px solid #000;background:repeating-linear-gradient(90deg,#000 0 .3mm,transparent .3mm 10mm)}
@page{size:${r.paper}mm auto;margin:0}
@media print{.receipt{margin:0 0 0 ${(r.paper - width) / 2}mm}}`
}

export function renderPrint(doc: DocType, orders: any[], opts: PrintOptions = {}) {
  const r = opts.receipt || DEFAULT_RECEIPT
  const fit = opts.fit || DEFAULT_FIT
  const copies = doc === "receipt" ? Math.max(1, Math.min(2, opts.copies || 1)) : 1
  const one = (o: any) => {
    if (doc !== "receipt") return ({ invoice, slip, label } as Record<string, (o: any) => string>)[doc](o)
    const html = receipt(o, r)
    if (!opts.test) return html
    const width = Math.min(fit.width || r.paper, r.paper)
    return html.replace('<section class="page receipt">', `<section class="page receipt"><div class="rc-ruler">Test receipt · printing width ${width} mm<i></i>If an edge or a mark is cut off, make the printing width smaller.</div>`)
  }
  const pageSize = doc === "label" ? "@page{size:100mm 150mm;margin:0}" : doc === "receipt" ? receiptCss(r, fit) : "@page{size:A4;margin:0}"
  const title = { invoice: "Invoice", slip: "Packing slip", label: "Delivery label", receipt: "Receipt" }[doc]
  return `<!doctype html><html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1">
<title>${title}${orders.length === 1 ? ` #${orders[0].display_id}` : ` × ${orders.length}`} · KeenCares</title>
<link rel="preconnect" href="https://fonts.gstatic.com"><link href="https://fonts.googleapis.com/css2?family=Hind+Siliguri:wght@400;600;700&display=swap" rel="stylesheet"><style>${CSS}${pageSize}</style></head><body${doc === "receipt" ? ` data-paper="${r.paper}"` : ""}>
${opts.preview ? "" : `<div class="toolbar"><span>${title} · ${orders.length} order${orders.length === 1 ? "" : "s"}</span><button onclick="window.print()">🖨 Print</button></div>`}
${orders.flatMap((o) => Array.from({ length: copies }, () => one(o))).join("\n")}
${opts.preview ? "" : `<script>if(window.KcPrint)window.print=function(){window.KcPrint.print()};window.addEventListener("load",function(){if(new URLSearchParams(location.search).get("auto")==="1")setTimeout(function(){window.print()},300)})</script>`}
</body></html>`
}

/** Label sizes for a thermal label printer, width x height in mm. The printer's own roll decides which one fits. */
export const LABEL_SIZES = { "38x25": [38, 25], "50x30": [50, 30] } as const
export type LabelSize = keyof typeof LABEL_SIZES

/** Shelf / product barcode labels: the name, the price and a Code 128 barcode, one label per page, `count` copies. */
export function renderBarcodeLabels(item: { title: string; price: number; code: string }, count: number, size: LabelSize) {
  const [w, h] = LABEL_SIZES[size]
  const one = `<section class="page bl"><div class="bl-name">${e(item.title)}</div>${code128Svg(item.code, { height: 40, module: 1.4 })}<div class="bl-price">${taka(item.price)}</div></section>`
  return `<!doctype html><html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1">
<title>Barcode labels · ${e(item.title)}</title><style>${CSS}
.bl{width:${w}mm;height:${h}mm;padding:1.5mm 2mm;display:flex;flex-direction:column;align-items:center;justify-content:space-between;text-align:center;margin:8px auto}
.bl-name{font-size:8px;line-height:1.15;font-weight:700;max-height:2.3em;overflow:hidden;width:100%}
.bl svg{width:100%;height:auto;max-height:${Math.round(h * 0.5)}mm}
.bl-price{font-size:12px;font-weight:900;line-height:1}
@page{size:${w}mm ${h}mm;margin:0}</style></head><body>
<div class="toolbar"><span>${count} label${count === 1 ? "" : "s"} · ${w} × ${h} mm</span><button onclick="window.print()">🖨 Print</button></div>
${Array.from({ length: count }, () => one).join("\n")}
<script>if(window.KcPrint)window.print=function(){window.KcPrint.print()};window.addEventListener("load",function(){if(new URLSearchParams(location.search).get("auto")==="1")setTimeout(function(){window.print()},300)})</script>
</body></html>`
}
