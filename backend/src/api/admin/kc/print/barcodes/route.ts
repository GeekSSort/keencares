import type { MedusaRequest, MedusaResponse } from "@medusajs/framework/http"
import { linkBarcode } from "../../../../../lib/counter-stock"
import { pricedVariants } from "../../../../../lib/counter-catalogue"
import { LABEL_SIZES, LabelSize, renderBarcodeLabels } from "../../../../../lib/print"

/**
 * GET /admin/kc/print/barcodes?variant_id=&count=&size=38x25|50x30[&auto=1] — barcode labels to stick on a product.
 * A product with no barcode (and no SKU) is given a shop barcode first (12 digits starting 20, the range kept
 * for a shop's own codes), saved on the product so the till finds it when the label is scanned.
 */
export async function GET(req: MedusaRequest, res: MedusaResponse) {
  const q = req.query as Record<string, string>
  const [item] = await pricedVariants(req.scope, { id: String(q.variant_id || "") }, 1)
  if (!item) return res.status(404).send("Product not found")
  let code = item.barcode || item.sku
  if (!code) {
    // ponytail: a random code; a clash with another product is refused by linkBarcode, so try a few times
    for (let i = 0; i < 5 && !code; i++) {
      const made = "20" + String(Math.floor(Math.random() * 1e10)).padStart(10, "0")
      await linkBarcode(req.scope, item.variant_id, made).then(() => { code = made }).catch(() => {})
    }
    if (!code) return res.status(500).send("Could not make a barcode. Try again.")
  }
  const size = (q.size in LABEL_SIZES ? q.size : "38x25") as LabelSize
  const count = Math.min(Math.max(1, Math.floor(Number(q.count)) || 1), 500)
  res.setHeader("Content-Type", "text/html; charset=utf-8")
  res.setHeader("Cache-Control", "no-store")
  res.send(renderBarcodeLabels({ title: item.title, price: item.price, code }, count, size))
}
