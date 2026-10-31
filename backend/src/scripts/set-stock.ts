/**
 * Loads shelf counts from a spreadsheet and switches stock tracking on for those products.
 *
 *   STOCK_FILE=./data/stock.csv yarn set-stock
 *
 * The file is CSV with a header row: the product's SKU or barcode, the quantity, and optionally the cost price
 * (what one unit cost the shop). Leave the quantity empty to load only the cost.
 *   sku,quantity,cost,tax
 *   kc-44493917552705,24,310,2.4
 * The fourth column is optional too: the product's own tax rate in percent (0 = no tax), for products that
 * are not taxed at the shop's rate.
 * Products not in the file are left exactly as they are. Staff can also count one product at a time in
 * admin > Counter sale > Stock count.
 */
import { readFileSync } from "fs"
import { ExecArgs } from "@medusajs/framework/types"
import { ContainerRegistrationKeys, Modules } from "@medusajs/framework/utils"
import { setCost, setStock } from "../lib/counter-stock"
import { setProductTax } from "../lib/tax"

export default async function setStockFromFile({ container }: ExecArgs) {
  const logger = container.resolve(ContainerRegistrationKeys.LOGGER)
  const file = process.env.STOCK_FILE
  if (!file) return logger.error("Set STOCK_FILE to a CSV file with columns: sku,quantity")
  const rows = readFileSync(file, "utf8").split(/\r?\n/).slice(1).map((l) => l.split(",").map((c) => c.trim())).filter((r) => r[0])
  const products = container.resolve(Modules.PRODUCT)
  let done = 0
  const problems: string[] = []
  for (const [code, qty, cost, taxRate] of rows) {
    const quantity = Number(qty)
    if (qty && (!Number.isInteger(quantity) || quantity < 0)) { problems.push(`${code}: "${qty}" is not a whole number`); continue }
    if (cost && !(Number(cost) >= 0)) { problems.push(`${code}: cost "${cost}" is not a number`); continue }
    if (taxRate && !(Number(taxRate) >= 0 && Number(taxRate) <= 50)) { problems.push(`${code}: tax "${taxRate}" is not a rate between 0 and 50`); continue }
    const [variant] = await products.listProductVariants({ $or: [{ sku: code }, { barcode: code }] } as any, { take: 1, select: ["id", "product_id"] })
    if (!variant) { problems.push(`${code}: no product has this SKU or barcode`); continue }
    if (qty) await setStock(container, variant.id, quantity)
    if (cost) await setCost(container, variant.id, Number(cost))
    if (taxRate && variant.product_id) await setProductTax(container, variant.product_id, Number(taxRate))
    done++
  }
  logger.info(`Stock set for ${done} of ${rows.length} products`)
  problems.forEach((p) => logger.warn(`Skipped ${p}`))
}
