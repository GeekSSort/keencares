/**
 * Loads shelf counts from a spreadsheet and switches stock tracking on for those products.
 *
 *   STOCK_FILE=./data/stock.csv yarn set-stock
 *
 * The file is CSV with a header row and two columns: the product's SKU or barcode, then the quantity.
 *   sku,quantity
 *   kc-44493917552705,24
 * Products not in the file are left exactly as they are. Staff can also count one product at a time in
 * admin > Counter sale > Stock count.
 */
import { readFileSync } from "fs"
import { ExecArgs } from "@medusajs/framework/types"
import { ContainerRegistrationKeys, Modules } from "@medusajs/framework/utils"
import { setStock } from "../lib/counter"

export default async function setStockFromFile({ container }: ExecArgs) {
  const logger = container.resolve(ContainerRegistrationKeys.LOGGER)
  const file = process.env.STOCK_FILE
  if (!file) return logger.error("Set STOCK_FILE to a CSV file with columns: sku,quantity")
  const rows = readFileSync(file, "utf8").split(/\r?\n/).slice(1).map((l) => l.split(",").map((c) => c.trim())).filter((r) => r[0])
  const products = container.resolve(Modules.PRODUCT)
  let done = 0
  const problems: string[] = []
  for (const [code, qty] of rows) {
    const quantity = Number(qty)
    if (!Number.isInteger(quantity) || quantity < 0) { problems.push(`${code}: "${qty}" is not a whole number`); continue }
    const [variant] = await products.listProductVariants({ $or: [{ sku: code }, { barcode: code }] } as any, { take: 1, select: ["id"] })
    if (!variant) { problems.push(`${code}: no product has this SKU or barcode`); continue }
    await setStock(container, variant.id, quantity)
    done++
  }
  logger.info(`Stock set for ${done} of ${rows.length} products`)
  problems.forEach((p) => logger.warn(`Skipped ${p}`))
}
